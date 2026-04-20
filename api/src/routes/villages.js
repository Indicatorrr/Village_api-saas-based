const express = require('express')
const router = express.Router()
const { authenticateApiKey } = require('../middleware/authMiddleware')
const { apiLimiter } = require('../middleware/rateLimiter')
const {
  search, getStates, getDistricts,
  getSubDistricts, getVillages, autocomplete
} = require('../controllers/villageController')

router.use(authenticateApiKey)
router.use(apiLimiter)

router.get('/search', search)
router.get('/states', getStates)
router.get('/states/:id/districts', getDistricts)
router.get('/districts/:id/subdistricts', getSubDistricts)
router.get('/subdistricts/:id/villages', getVillages)
router.get('/autocomplete', autocomplete)

module.exports = router