const { ApiKey } = require('../models')
const logger = require('../utils/logger')

/**
 * API Key Authentication Middleware
 * Verifies the API key in the request header
 */
const apiKeyAuth = async (req, res, next) => {
  try {
    const apiKey = req.headers['x-api-key'] || req.query.apiKey

    if (!apiKey) {
      logger.warn('API key is missing')
      return res.status(401).json({
        status: 'error',
        message: 'API key is required',
      })
    }

    // Find the API key in the database
    const key = await ApiKey.findOne({
      where: { key: apiKey, isActive: true },
    })

    if (!key) {
      logger.warn(`Invalid API key attempt: ${apiKey}`)
      return res.status(403).json({
        status: 'error',
        message: 'Invalid API key',
      })
    }

    // Update last used timestamp
    await key.update({ lastUsedAt: new Date() })

    // Attach service info to request
    req.service = {
      id: key.serviceId,
      name: key.serviceName,
    }

    next()
  } catch (error) {
    logger.error(`Authentication error: ${error.message}`, { error })
    res.status(500).json({
      status: 'error',
      message: 'Authentication failed',
    })
  }
}

/**
 * Rate limiting middleware
 * Limits requests per API key
 */
const rateLimit = (req, res, next) => {
  // Implementation using express-rate-limit or similar
  // This is a placeholder for actual rate limiting logic
  next()
}

module.exports = {
  apiKeyAuth,
  rateLimit,
}
