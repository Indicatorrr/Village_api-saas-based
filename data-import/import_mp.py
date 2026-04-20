
import os
import pandas as pd
import psycopg2
from psycopg2.extras import execute_values
from dotenv import load_dotenv

load_dotenv()

# ---------- DATABASE ----------
conn = psycopg2.connect(os.getenv("DATABASE_URL"))
cur = conn.cursor()

# ---------- READ ORIGINAL XLS ----------
xls_path = "./dataset/Rdir_2011_23_MADHYA_PRADESH.xls"

# Open the XLS and inspect sheets
xls = pd.ExcelFile(xls_path, engine="xlrd")
print("Available sheets:", xls.sheet_names)

# Usually the first sheet is summary and the second has village data
sheet_name = xls.sheet_names[1] if len(xls.sheet_names) > 1 else xls.sheet_names[0]
print(f"Using sheet: {sheet_name}")

# Read sheet without assuming headers
raw_df = pd.read_excel(
    xls_path,
    sheet_name=sheet_name,
    header=None,
    engine="xlrd",
    dtype=str,
)

# Find the header row containing village column names
header_row = None
for i, row in raw_df.iterrows():
    text = " ".join(
        [str(v).strip().upper() for v in row.tolist() if pd.notna(v)]
    )

    if "STATE" in text and "DISTRICT" in text and (
        "PLCN" in text or "AREA" in text
    ):
        header_row = i
        break

if header_row is None:
    print(raw_df.head(15))
    raise Exception("Could not find village-data header row")

print(f"Found header row at: {header_row}")

# Read again using the detected header row
df = pd.read_excel(
    xls_path,
    sheet_name=sheet_name,
    header=header_row,
    engine="xlrd",
    dtype=str,
)

# Clean column names
df.columns = [str(c).strip() for c in df.columns]
print("Columns:", df.columns.tolist())

# Normalize columns
# Normalize columns
rename_map = {}

district_name_seen = 0

for col in df.columns:
    c = str(col).upper().strip()

    if "STC" in c:
        rename_map[col] = "MDDS STC"

    elif "STATE NAME" in c:
        rename_map[col] = "STATE NAME"

    elif "DTC" in c and "SUB" not in c:
        rename_map[col] = "MDDS DTC"

    elif "SUB" in c and "DT" in c:
        rename_map[col] = "MDDS Sub_DT"

    elif "PLCN" in c:
        rename_map[col] = "MDDS PLCN"

    elif "AREA NAME" in c or "VILLAGE NAME" in c:
        rename_map[col] = "Area Name"

    elif "DISTRICT NAME" in c:
        district_name_seen += 1

        if district_name_seen == 1:
            rename_map[col] = "DISTRICT NAME"
        else:
            rename_map[col] = "SUB-DISTRICT NAME"

df = df.rename(columns=rename_map)

required = [
    "MDDS STC",
    "STATE NAME",
    "MDDS DTC",
    "DISTRICT NAME",
    "MDDS Sub_DT",
    "SUB-DISTRICT NAME",
    "MDDS PLCN",
    "Area Name",
]

missing = [c for c in required if c not in df.columns]
if missing:
    print("Missing columns:", missing)
    print("Actual columns:", df.columns.tolist())
    raise Exception("Could not map required columns")

# Keep only required columns
df = df[required]

# Clean data
for col in df.columns:
    df[col] = df[col].astype(str).str.strip()

# Remove blank / invalid rows
df = df[
    (df["MDDS PLCN"] != "") &
    (df["MDDS PLCN"] != "000000") &
    (df["MDDS PLCN"].str.lower() != "nan")
]

print(f"Found {len(df)} Madhya Pradesh villages")

# ---------- COUNTRY ----------
cur.execute('SELECT id FROM "Country" WHERE code = %s', ('IN',))
country_id = cur.fetchone()[0]

# ---------- STATE ----------
state_code = str(df["MDDS STC"].iloc[0]).zfill(2)

cur.execute(
    '''
    INSERT INTO "State" (name, code, "countryId", "createdAt")
    VALUES (%s, %s, %s, NOW())
    ON CONFLICT (code) DO NOTHING
    RETURNING id
    ''',
    ("Madhya Pradesh", state_code, country_id)
)

result = cur.fetchone()
if result:
    state_id = result[0]
else:
    cur.execute('SELECT id FROM "State" WHERE code = %s', (state_code,))
    state_id = cur.fetchone()[0]

# ---------- INSERT DATA ----------
district_cache = {}
subdistrict_cache = {}
village_batch = []

for _, row in df.iterrows():
    district_code = str(row["MDDS DTC"]).zfill(3)
    district_name = str(row["DISTRICT NAME"]).title()

    if district_code not in district_cache:
        cur.execute(
            '''
            INSERT INTO "District" (name, code, "stateId", "createdAt")
            VALUES (%s, %s, %s, NOW())
            ON CONFLICT (code) DO NOTHING
            RETURNING id
            ''',
            (district_name, district_code, state_id)
        )

        result = cur.fetchone()
        if result:
            district_cache[district_code] = result[0]
        else:
            cur.execute('SELECT id FROM "District" WHERE code = %s', (district_code,))
            district_cache[district_code] = cur.fetchone()[0]

    district_id = district_cache[district_code]

    subdistrict_code = str(row["MDDS Sub_DT"]).zfill(5)
    subdistrict_name = str(row["SUB-DISTRICT NAME"]).title()

    if subdistrict_code not in subdistrict_cache:
        cur.execute(
            '''
            INSERT INTO "SubDistrict" (name, code, "districtId", "createdAt")
            VALUES (%s, %s, %s, NOW())
            ON CONFLICT (code) DO NOTHING
            RETURNING id
            ''',
            (subdistrict_name, subdistrict_code, district_id)
        )

        result = cur.fetchone()
        if result:
            subdistrict_cache[subdistrict_code] = result[0]
        else:
            cur.execute('SELECT id FROM "SubDistrict" WHERE code = %s', (subdistrict_code,))
            subdistrict_cache[subdistrict_code] = cur.fetchone()[0]

    subdistrict_id = subdistrict_cache[subdistrict_code]

    village_batch.append(
        (
            str(row["Area Name"]).title(),
            str(row["MDDS PLCN"]).zfill(6),
            subdistrict_id,
        )
    )

# Insert in small batches
batch_size = 500

for i in range(0, len(village_batch), batch_size):
    batch = village_batch[i:i + batch_size]

    execute_values(
        cur,
        '''
        INSERT INTO "Village" (name, code, "subDistrictId", "createdAt")
        VALUES %s
        ON CONFLICT (code) DO NOTHING
        ''',
        batch,
        template="(%s, %s, %s, NOW())"
    )

    conn.commit()
    print(f"Inserted {min(i + batch_size, len(village_batch))}/{len(village_batch)} villages")

print("✅ Madhya Pradesh imported successfully")

cur.close()
conn.close()

