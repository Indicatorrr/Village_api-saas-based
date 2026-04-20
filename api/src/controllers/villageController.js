const prisma = require('../config/db')

// Search villages
const search = async (req, res) => {
  const { q, state, district, limit = 20 } = req.query

  if (!q || q.length < 2) {
    return res.status(400).json({
      success: false,
      error: 'INVALID_QUERY',
      message: 'Search query must be at least 2 characters'
    })
  }

  try {
    const villages = await prisma.village.findMany({
      where: {
        name: { contains: q, mode: 'insensitive' },
        ...(district && {
          subDistrict: { district: { name: { contains: district, mode: 'insensitive' } } }
        }),
        ...(state && {
          subDistrict: {
            district: { state: { name: { contains: state, mode: 'insensitive' } } }
          }
        })
      },
      include: {
        subDistrict: {
          include: {
            district: { include: { state: { include: { country: true } } } }
          }
        }
      },
      take: parseInt(limit)
    })

    const formatted = villages.map(v => ({
      value: `village_${v.id}`,
      label: v.name,
      fullAddress: `${v.name}, ${v.subDistrict.name}, ${v.subDistrict.district.name}, ${v.subDistrict.district.state.name}, India`,
      hierarchy: {
        village: v.name,
        villageCode: v.code,
        subDistrict: v.subDistrict.name,
        district: v.subDistrict.district.name,
        state: v.subDistrict.district.state.name,
        country: 'India'
      }
    }))

    res.json({ success: true, count: formatted.length, data: formatted })
  } catch (error) {
    res.status(500).json({ success: false, message: 'Search failed' })
  }
}

// Get all states
const getStates = async (req, res) => {
  try {
    const states = await prisma.state.findMany({
      select: { id: true, name: true, code: true }
    })
    res.json({ success: true, count: states.length, data: states })
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch states' })
  }
}

// Get districts by state
const getDistricts = async (req, res) => {
  const { id } = req.params
  try {
    const districts = await prisma.district.findMany({
      where: { stateId: parseInt(id) },
      select: { id: true, name: true, code: true }
    })
    res.json({ success: true, count: districts.length, data: districts })
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch districts' })
  }
}

// Get subdistricts by district
const getSubDistricts = async (req, res) => {
  const { id } = req.params
  try {
    const subDistricts = await prisma.subDistrict.findMany({
      where: { districtId: parseInt(id) },
      select: { id: true, name: true, code: true }
    })
    res.json({ success: true, count: subDistricts.length, data: subDistricts })
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch sub-districts' })
  }
}

// Get villages by subdistrict
const getVillages = async (req, res) => {
  const { id } = req.params
  const { page = 1, limit = 50 } = req.query
  try {
    const villages = await prisma.village.findMany({
      where: { subDistrictId: parseInt(id) },
      select: { id: true, name: true, code: true },
      skip: (parseInt(page) - 1) * parseInt(limit),
      take: parseInt(limit)
    })
    res.json({ success: true, count: villages.length, data: villages })
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch villages' })
  }
}

// Autocomplete
const autocomplete = async (req, res) => {
  const { q } = req.query
  if (!q || q.length < 2) {
    return res.status(400).json({ success: false, message: 'Min 2 characters required' })
  }

  try {
    const villages = await prisma.village.findMany({
      where: { name: { contains: q, mode: 'insensitive' } },
      include: {
        subDistrict: { include: { district: { include: { state: true } } } }
      },
      take: 10
    })

    const suggestions = villages.map(v => ({
      label: `${v.name} (${v.subDistrict.name}, ${v.subDistrict.district.name}, ${v.subDistrict.district.state.name})`,
      value: v.id,
      hierarchy: {
        village: v.name,
        subDistrict: v.subDistrict.name,
        district: v.subDistrict.district.name,
        state: v.subDistrict.district.state.name
      }
    }))

    res.json({ success: true, data: suggestions })
  } catch (error) {
    res.status(500).json({ success: false, message: 'Autocomplete failed' })
  }
}

module.exports = { search, getStates, getDistricts, getSubDistricts, getVillages, autocomplete }