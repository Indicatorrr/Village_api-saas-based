const rateLimit = require('express-rate-limit')

const planLimits = {
  free: 5000,
  premium: 50000,
  pro: 300000,
  unlimited: 1000000
}

const apiLimiter = rateLimit({
  windowMs: 24 * 60 * 60 * 1000, // 24 hours
  max: (req) => {
    const plan = req.user?.planType || 'free'
    return planLimits[plan] || planLimits.free
  },
  message: {
    success: false,
    error: 'RATE_LIMITED',
    message: 'Daily quota exceeded. Please upgrade your plan.'
  },
  standardHeaders: true,
  legacyHeaders: false
})

module.exports = { apiLimiter }