const express = require('express')
const router = express.Router()
const { authenticateJWT } = require('../middleware/authMiddleware')
const prisma = require('../config/db')

// Middleware: admin only
router.use(authenticateJWT)
router.use((req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Admin access required' })
  }
  next()
})

// Get all users
router.get('/users', async (req, res) => {
  const users = await prisma.user.findMany({
    select: { id: true, email: true, businessName: true, planType: true, status: true, createdAt: true }
  })
  res.json({ success: true, data: users })
})

// Approve user
router.patch('/users/:id/approve', async (req, res) => {
  const user = await prisma.user.update({
    where: { id: parseInt(req.params.id) },
    data: { status: 'active' }
  })
  res.json({ success: true, message: 'User approved', data: user })
})

// Change plan
router.patch('/users/:id/plan', async (req, res) => {
  const { planType } = req.body
  const user = await prisma.user.update({
    where: { id: parseInt(req.params.id) },
    data: { planType }
  })
  res.json({ success: true, message: 'Plan updated', data: user })
})

// Dashboard stats
router.get('/stats', async (req, res) => {
  const [totalUsers, activeUsers, totalLogs] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { status: 'active' } }),
    prisma.apiLog.count()
  ])
  res.json({ success: true, data: { totalUsers, activeUsers, totalApiRequests: totalLogs } })
})

module.exports = router