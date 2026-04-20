const { PrismaClient } = require('@prisma/client')
const { PrismaPg } = require('@prisma/adapter-pg')
const { Pool } = require('pg')
const bcrypt = require('bcryptjs')
require('dotenv').config()

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
})

const adapter = new PrismaPg(pool)

const prisma = new PrismaClient({
  adapter
})
async function main() {

  // Check if admin already exists so we don't create duplicates
  const existing = await prisma.user.findUnique({
    where: { email: 'admin@villageapi.com' }
  })

  if (existing) {
    console.log('⚠️  Admin already exists, skipping creation')
    return
  }

  const hashedPassword = await bcrypt.hash('admin123', 10)

  const admin = await prisma.user.create({
    data: {
      email: 'admin@villageapi.com',
      password: hashedPassword,
      businessName: 'Village API Admin',
      status: 'active',       // admin is already active
      planType: 'unlimited'   // admin gets unlimited access
    }
  })

  console.log('✅ Admin user created!')
  console.log('   Email:    admin@villageapi.com')
  console.log('   Password: admin123')
  console.log('   Plan:     unlimited')
  console.log('   Status:   active')
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())