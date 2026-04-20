const jwt = require('jsonwebtoken')
const prisma = require('../config/db')

const authenticateApiKey = async (req, res, next) => {
  const apiKey = req.headers['x-api-key']

  if (!apiKey) {
    return res.status(401).json({
      success: false,
      error: 'INVALID_API_KEY',
      message: 'API key is required'
    })
  }

  try {
    const keyRecord = await prisma.apiKey.findUnique({
      where: { key: apiKey },
      include: { user: true }
    })

    if (!keyRecord || !keyRecord.isActive) {
      return res.status(401).json({
        success: false,
        error: 'INVALID_API_KEY',
        message: 'Invalid or inactive API key'
      })
    }

    if (keyRecord.user.status !== 'active') {
      return res.status(403).json({
        success: false,
        error: 'ACCESS_DENIED',
        message: 'Account not yet approved'
      })
    }

    req.user = keyRecord.user
    req.apiKey = keyRecord
    next()
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' })
  }
}

const authenticateJWT = (req, res, next) => {
  const token = req.headers['authorization']?.split(' ')[1]

  if (!token) {
    return res.status(401).json({ success: false, message: 'Token required' })
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET)
    req.user = decoded
    next()
  } catch {
    res.status(401).json({ success: false, message: 'Invalid token' })
  }
}

module.exports = { authenticateApiKey, authenticateJWT }