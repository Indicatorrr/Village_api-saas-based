const express = require('express')
const router = express.Router()
const { register, login, generateApiKey } = require('../controllers/authController')
const { authenticateJWT } = require('../middleware/authMiddleware')

router.post('/register', register)
router.post('/login', login)
router.post('/keys/generate', authenticateJWT, generateApiKey)

module.exports = router