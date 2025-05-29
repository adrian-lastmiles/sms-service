const BaseSMSProvider = require('./base.provider')
const logger = require('../utils/logger')

/**
 * Mock SMS Provider for testing and development
 */
class MockSMSProvider extends BaseSMSProvider {
  constructor(config = {}) {
    super(config)
    this._validateConfig()
  }

  async send(to, message, options = {}) {
    try {
      logger.info(`[MockSMSProvider] Sending SMS to ${to}: ${message}`)

      // Simulate network delay
      await new Promise((resolve) => setTimeout(resolve, 100))

      // For demo purposes, fail 10% of the time
      const shouldFail = Math.random() < 0.1

      if (shouldFail) {
        throw new Error('Failed to send SMS (simulated error)')
      }

      return {
        success: true,
        provider: this.getName(),
        messageId: `mock-${Date.now()}`,
        to,
        message,
        timestamp: new Date().toISOString(),
        metadata: {
          simulated: true,
        },
      }
    } catch (error) {
      logger.error(`[MockSMSProvider] Error sending SMS: ${error.message}`)
      throw error
    }
  }

  _validateConfig() {
    // No specific validation needed for mock provider
  }
}

module.exports = MockSMSProvider
