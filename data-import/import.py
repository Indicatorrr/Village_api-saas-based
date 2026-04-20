
import os
import glob
import subprocess
import pandas as pd
import psycopg2
from psycopg2.extras import execute_values
from dotenv import load_dotenv

load_dotenv()

# ---------- DATABASE CONNECTION ----------
conn = psycopg2.connect(os.getenv("DATABASE_URL"))
conn.autocommit = False
cur = conn.cursor()
print("✅ Connected to database")


# ---------- STEP 1: Create India root country ----------
cur.execute("""
    INSERT INTO "Country" (name, code, "createdAt")
    VALUES ('India', 'IN', NOW())
    ON CONFLICT (code) DO NOTHING
    RETURNING id
""")

result = cur.fetchone()
if result:
    country_id = result[0]
else:
    cur.execute('SELECT id FROM "Country" WHERE code = %s', ('IN',))
    country_id = cur.fetchone()[0]

conn.commit()
print(f"✅ Country India ready (id={country_id})")


# ---------- STEP 2: Convert all XLS / ODS files to CSV ----------
print("\n📁 Converting spreadsheet files to CSV...")

csv_folder = "./converted_csv"
os.makedirs(csv_folder, exist_ok=True)

xls_files = glob.glob("./dataset/*.xls")
xlsx_files = glob.glob("./dataset/*.xlsx")
ods_files = glob.glob("./dataset/*.ods")

all_files = xls_files + xlsx_files + ods_files

print(f"Found {len(all_files)} source files")

for f in all_files:
    filename = os.path.basename(f)

    full_path = os.path.abspath(f)
    output_path = os.path.abspath(csv_folder)

    result = subprocess.run(
        [
            r"C:\Program Files\LibreOffice\program\soffice.exe",
            "--headless",
            "--convert-to",
            "csv",
            full_path,
            "--outdir",
            output_path,
        ],
        capture_output=True,
        text=True,
    )

    if result.returncode != 0:
        print(f"❌ Failed to convert {filename}")
        print(result.stderr)
    else:
        print(f"✅ Converted: {filename}")


# ---------- STEP 3: Import all CSV files ----------
csv_files = sorted(glob.glob(f"{csv_folder}/*.csv"))
print(f"\n📊 Found {len(csv_files)} CSV files to import\n")

total_states = 0
total_villages = 0

for csv_path in csv_files:
    filename = os.path.basename(csv_path)
    print(f"\n➡️ Processing {filename}")

    # ---------- Read CSV safely ----------
    try:
        df = pd.read_csv(
            csv_path,
            dtype=str,
            encoding="utf-8",
            on_bad_lines="skip"
        )
    except UnicodeDecodeError:
        try:
            df = pd.read_csv(
                csv_path,
                dtype=str,
                encoding="latin1",
                on_bad_lines="skip"
            )
        except Exception as e:
            print(f"❌ Could not read {filename}: {e}")
            continue
    except Exception as e:
        print(f"❌ Could not read {filename}: {e}")
        continue

    # ---------- Clean column names ----------
    df.columns = [str(col).strip() for col in df.columns]

    # Flexible mapping because some states (especially Madhya Pradesh)
    # may have slightly different column names
    column_map = {
        'MDDS STC': ['MDDS STC', 'STC', 'State Code'],
        'STATE NAME': ['STATE NAME', 'State Name'],
        'MDDS DTC': ['MDDS DTC', 'DTC', 'District Code'],
        'DISTRICT NAME': ['DISTRICT NAME', 'District Name'],
        'MDDS Sub_DT': ['MDDS Sub_DT', 'MDDS SUB_DT', 'Sub District Code'],
        'SUB-DISTRICT NAME': [
            'SUB-DISTRICT NAME',
            'SUB DISTRICT NAME',
            'Sub-District Name'
        ],
        'MDDS PLCN': ['MDDS PLCN', 'PLCN', 'Village Code'],
        'Area Name': ['Area Name', 'AREA NAME', 'Village Name']
    }

    rename_dict = {}

    for standard_col, alternatives in column_map.items():
        for alt in alternatives:
            if alt in df.columns:
                rename_dict[alt] = standard_col
                break

    df = df.rename(columns=rename_dict)

    required_columns = [
        'MDDS STC',
        'STATE NAME',
        'MDDS DTC',
        'DISTRICT NAME',
        'MDDS Sub_DT',
        'SUB-DISTRICT NAME',
        'MDDS PLCN',
        'Area Name'
    ]

    missing_columns = [
        col for col in required_columns
        if col not in df.columns
    ]

    if missing_columns:
        print(
            f"⏭️ Skipping {filename} because these columns are missing: {missing_columns}"
        )
        continue

    # Keep only the needed columns
    df = df[required_columns]

    # ---------- Clean whitespace ----------
    for col in df.columns:
        df[col] = df[col].astype(str).str.strip()

    # ---------- Remove invalid / summary rows ----------
    df = df[
        (df['MDDS PLCN'].notna()) &
        (df['MDDS PLCN'] != '') &
        (df['MDDS PLCN'] != '000000') &
        (df['Area Name'].notna()) &
        (df['Area Name'] != '')
    ]

    if len(df) == 0:
        print(f"⚠️ No valid village rows found in {filename}")
        continue

    # ---------- State ----------
    state_name = str(df['STATE NAME'].iloc[0]).title()
    state_code = str(df['MDDS STC'].iloc[0]).zfill(2)

    print(f"🗺️ Importing {state_name} ({len(df)} villages)")

    cur.execute("""
        INSERT INTO "State" (name, code, "countryId", "createdAt")
        VALUES (%s, %s, %s, NOW())
        ON CONFLICT (code) DO NOTHING
        RETURNING id
    """, (state_name, state_code, country_id))

    result = cur.fetchone()

    if result:
        state_id = result[0]
    else:
        cur.execute(
            'SELECT id FROM "State" WHERE code = %s',
            (state_code,)
        )
        state_id = cur.fetchone()[0]

    district_cache = {}
    subdistrict_cache = {}
    village_batch = []

    # ---------- Process each row ----------
    for _, row in df.iterrows():
        district_name = str(row['DISTRICT NAME']).title()
        district_code = str(row['MDDS DTC']).zfill(3)

        subdistrict_name = str(row['SUB-DISTRICT NAME']).title()
        subdistrict_code = str(row['MDDS Sub_DT']).zfill(5)

        village_name = str(row['Area Name']).title()
        village_code = str(row['MDDS PLCN']).zfill(6)

        # Skip malformed rows
        if village_name.lower() == 'nan' or village_code == '000000':
            continue

        # ---------- District ----------
        if district_code not in district_cache:
            cur.execute("""
                INSERT INTO "District" (name, code, "stateId", "createdAt")
                VALUES (%s, %s, %s, NOW())
                ON CONFLICT (code) DO NOTHING
                RETURNING id
            """, (district_name, district_code, state_id))

            result = cur.fetchone()
            if result:
                district_cache[district_code] = result[0]
            else:
                cur.execute(
                    'SELECT id FROM "District" WHERE code = %s',
                    (district_code,)
                )
                district_cache[district_code] = cur.fetchone()[0]

        district_id = district_cache[district_code]

        # ---------- SubDistrict ----------
        if subdistrict_code not in subdistrict_cache:
            cur.execute("""
                INSERT INTO "SubDistrict" (name, code, "districtId", "createdAt")
                VALUES (%s, %s, %s, NOW())
                ON CONFLICT (code) DO NOTHING
                RETURNING id
            """, (subdistrict_name, subdistrict_code, district_id))

            result = cur.fetchone()
            if result:
                subdistrict_cache[subdistrict_code] = result[0]
            else:
                cur.execute(
                    'SELECT id FROM "SubDistrict" WHERE code = %s',
                    (subdistrict_code,)
                )
                subdistrict_cache[subdistrict_code] = cur.fetchone()[0]

        subdistrict_id = subdistrict_cache[subdistrict_code]

        village_batch.append(
            (village_name, village_code, subdistrict_id)
        )

    # ---------- Insert villages in one batch ----------
    if village_batch:
        batch_size = 500

    for i in range(0, len(village_batch), batch_size):
        batch = village_batch[i:i + batch_size]

        execute_values(
            cur,
            """
            INSERT INTO "Village" (
                name,
                code,
                "subDistrictId",
                "createdAt"
            )
            VALUES %s
            ON CONFLICT (code) DO NOTHING
            """,
            batch,
            template="(%s, %s, %s, NOW())"
        )

        conn.commit()

    total_states += 1
    total_villages += len(village_batch)

    print(f"✅ Done: {len(village_batch)} villages inserted")


# ---------- FINAL SUMMARY ----------
cur.execute('SELECT COUNT(*) FROM "State"')
state_count = cur.fetchone()[0]

cur.execute('SELECT COUNT(*) FROM "District"')
district_count = cur.fetchone()[0]

cur.execute('SELECT COUNT(*) FROM "SubDistrict"')
subdistrict_count = cur.fetchone()[0]

cur.execute('SELECT COUNT(*) FROM "Village"')
village_count = cur.fetchone()[0]

print("\n" + "=" * 50)
print("✅ IMPORT COMPLETE")
print("=" * 50)
print(f"States:        {state_count}")
print(f"Districts:     {district_count}")
print(f"Sub-districts: {subdistrict_count}")
print(f"Villages:      {village_count:,}")
print("=" * 50)

cur.close()
conn.close()
