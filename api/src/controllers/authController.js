const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const crypto = require('crypto')
const prisma = require('../config/db')

// Register new B2B user
const register = async (req, res) => {
  const { email, password, businessName } = req.body

  if (!email || !password || !businessName) {
    return res.status(400).json({
      success: false,
      message: 'Email, password and business name are required'
    })
  }

  try {
    const existing = await prisma.user.findUnique({ where: { email } })
    if (existing) {
      return res.status(400).json({ success: false, message: 'Email already registered' })
    }

    const hashedPassword = await bcrypt.hash(password, 10)

    const user = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        businessName,
        status: 'pending'
      }
    })

    res.status(201).json({
      success: true,
      message: 'Registration successful. Await admin approval.',
      data: { id: user.id, email: user.email, businessName: user.businessName }
    })
  } catch (error) {
    res.status(500).json({ success: false, message: 'Registration failed' })
  }
}

// Login
const login = async (req, res) => {
  const { email, password } = req.body

  try {
    const user = await prisma.user.findUnique({ where: { email } })

    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' })
    }

    // Give admin email the admin role in the token
    const role = email === 'admin@villageapi.com' ? 'admin' : 'user'

    const token = jwt.sign(
      { id: user.id, email: user.email, planType: user.planType, role: role },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    )

    res.json({
      success: true,
      token,
      data: {
        id: user.id,
        email: user.email,
        businessName: user.businessName,
        planType: user.planType,
        role: role
      }
    })
  } catch (error) {
    res.status(500).json({ success: false, message: 'Login failed' })
  }
}

// Generate API Key
const generateApiKey = async (req, res) => {
  const { name } = req.body
  const userId = req.user.id

  try {
    const key = 'ak_' + crypto.randomBytes(16).toString('hex')
    const secret = 'as_' + crypto.randomBytes(16).toString('hex')
    const secretHash = await bcrypt.hash(secret, 10)

    const apiKey = await prisma.apiKey.create({
      data: { key, secretHash, name, userId }
    })

    // Secret shown ONLY once
    res.json({
      success: true,
      message: 'Store your secret safely — it will not be shown again',
      data: { keyName: name, apiKey: key, apiSecret: secret }
    })
  } catch (error) {
    res.status(500).json({ success: false, message: 'Key generation failed' })
  }
}

module.exports = { register, login, generateApiKey }