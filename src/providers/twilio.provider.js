const BaseSMSProvider = require('./base.provider')
const logger = require('../utils/logger')

/**
 * Twilio SMS Provider
 * Requires twilio package to be installed: npm install twilio
 */
class TwilioProvider extends BaseSMSProvider {
  constructor(config = {}) {
    super(config)
    this._validateConfig()
    this.client = null
    this._initializeClient()
  }

  _initializeClient() {
    try {
      // Lazy load the Twilio client to avoid requiring it if not used
      const twilio = require('twilio')
      this.client = twilio(this.config.accountSid, this.config.authToken)
    } catch (error) {
      throw new Error('Twilio client initialization failed. Make sure twilio package is installed.')
    }
  }

  async send(to, message, options = {}) {
    try {
      if (!this.client) {
        throw new Error('Twilio client not initialized')
      }

      const from = options.from || this.config.fromNumber

      if (!from) {
        throw new Error('"from" number is required for Twilio')
      }

      logger.info(`[TwilioProvider] Sending SMS to ${to} from ${from}`)

      const response = await this.client.messages.create({
        body: message,
        to,
        from,
        ...options.twilioOptions, // Allow passing additional Twilio-specific options
      })

      return {
        success: true,
        provider: this.getName(),
        messageId: response.sid,
        to: response.to,
        from: response.from,
        message: response.body,
        status: response.status,
        timestamp: response.dateCreated
          ? response.dateCreated.toISOString()
          : new Date().toISOString(),
        metadata: {
          accountSid: response.accountSid,
          numSegments: response.numSegments,
          uri: response.uri,
        },
      }
    } catch (error) {
      logger.error(`[TwilioProvider] Error sending SMS: ${error.message}`)
      throw new Error(`Failed to send SMS via Twilio: ${error.message}`)
    }
  }

  _validateConfig() {
    super._validateConfig()

    if (!this.config.accountSid || !this.config.authToken) {
      throw new Error('Twilio requires accountSid and authToken in config')
    }

    if (!this.config.fromNumber) {
      logger.warn('No default "from" number configured for Twilio. It must be provided in options.')
    }
  }
}

module.exports = TwilioProvider
