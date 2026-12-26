const SMS = require('../models/sms.model')
const ProviderManager = require('./provider.manager')
const logger = require('../utils/logger')

class SMSService {
  constructor() {
    if (SMSService.instance) {
      return SMSService.instance
    }

    this.providerManager = new ProviderManager()
    this.initializeProviders()
    SMSService.instance = this
  }

  /**
   * Initialize all available SMS providers
   */
  initializeProviders() {
    try {
      // Load providers from config
      const providers = [
        {
          name: 'mock',
          provider: require('../providers/mock.provider'),
          config: {},
        },
        {
          name: 'twilio',
          provider: require('../providers/twilio.provider'),
          config: {
            accountSid: process.env.TWILIO_ACCOUNT_SID,
            authToken: process.env.TWILIO_AUTH_TOKEN,
            fromNumber: process.env.TWILIO_FROM_NUMBER,
          },
          isDefault: true,
        },
        {
          name: 'kavenegar',
          provider: require('../providers/kavenegar.provider'),
          config: {
            apiKey: process.env.KAVENEGAR_API_KEY,
            sender: process.env.KAVENEGAR_SENDER,
          },
        },
        {
          name: 'payamresan',
          provider: require('../providers/payamresan.provider'),
          config: {
            apiKey: process.env.PAYAMRESAN_API_KEY,
            sender: process.env.PAYAMRESAN_SENDER,
          },
        },
        {
          name: 'farazsms',
          provider: require('../providers/farazsms.provider'),
          config: {
            apiKey: process.env.FARAZSMS_API_KEY,
            lineNumber: process.env.FARAZSMS_LINE_NUMBER || process.env.FARAZSMS_SENDER,
            patternCode: process.env.FARAZSMS_PATTERN_CODE,
            baseUrl: process.env.FARAZSMS_BASE_URL || 'https://api.farazsms.com',
            numberFormat: process.env.FARAZSMS_NUMBER_FORMAT || 'english',
          },
          isDefault: process.env.DEFAULT_SMS_PROVIDER === 'farazsms',
        },
      ]

      // Register providers
      providers.forEach(({ name, provider, config, isDefault = false }) => {
        if (config && Object.values(config).every(Boolean)) {
          this.providerManager.registerProvider(name, new provider(config), isDefault)
          logger.info(`Registered SMS provider: ${name}${isDefault ? ' (default)' : ''}`)
        } else {
          logger.warn(`Skipping provider ${name} due to missing configuration`)
        }
      })
    } catch (error) {
      logger.error('Failed to initialize SMS providers:', error)
      throw new Error('Failed to initialize SMS service')
    }
  }

  /**
   * Send an SMS message
   * @param {string} to - Recipient phone number
   * @param {string} message - Message content
   * @param {Object} [options] - Additional options
   * @param {string} [options.provider] - Specific provider to use
   * @param {Object} [options.providerOptions] - Provider-specific options
   * @param {string} [options.serviceId] - Service ID that sent the message
   * @param {string} [options.from] - Sender ID or number
   * @returns {Promise<Object>} - Result of the send operation
   */
  async sendSMS(to, message, options = {}) {
    const { provider, providerOptions = {}, serviceId = 'unknown', from } = options

    try {
      // Create SMS record in database
      const sms = await SMS.createSMS({
        serviceId,
        provider: provider || 'default',
        from: from || 'SMS Service',
        to,
        message,
        isOtp: false,
      })

      // Send the message using the provider manager
      const result = await this.providerManager.sendSMS(
        to,
        message,
        {
          ...providerOptions,
          from,
        },
        provider
      )

      // Update SMS record with result
      await SMS.updateStatus(sms.id, 'sent', {
        messageId: result.messageId,
        provider: result.provider,
        providerResponse: result.metadata?.rawResponse,
      })

      return {
        id: sms.id,
        status: 'sent',
        messageId: result.messageId,
        provider: result.provider,
        timestamp: new Date(),
      }
    } catch (error) {
      logger.error('Failed to send SMS:', error)

      // Update SMS record with error
      if (sms) {
        await SMS.updateStatus(sms.id, 'failed', {
          error: error.message,
          providerResponse: error.response?.data,
        })
      }

      throw new Error(`Failed to send SMS: ${error.message}`)
    }
  }

  /**
   * Send an OTP message
   * @param {string} to - Recipient phone number
   * @param {string} otp - OTP code
   * @param {Object} [options] - Additional options
   * @param {string} [options.message] - Custom message template (use {{otp}} as placeholder)
   * @param {string} [options.provider] - Specific provider to use
   * @param {Object} [options.providerOptions] - Provider-specific options
   * @param {string} [options.serviceId] - Service ID that sent the message
   * @returns {Promise<Object>} - Result of the send operation
   */
  async sendOTP(to, otp, options = {}) {
    const {
      message = 'Your verification code is: {{otp}}',
      provider,
      providerOptions = {},
      serviceId = 'unknown',
    } = options

    const otpMessage = message.replace('{{otp}}', otp)
    const otpLength = otp.length

    try {
      // Create SMS record in database
      const sms = await SMS.createSMS({
        serviceId,
        provider: provider || 'default',
        from: 'OTP Service',
        to,
        message: otpMessage,
        isOtp: true,
        otpLength,
      })

      // Send the OTP message using the provider manager
      const result = await this.providerManager.sendSMS(
        to,
        otpMessage,
        {
          ...providerOptions,
          isOtp: true,
          otpLength,
        },
        provider
      )

      // Update SMS record with result
      await SMS.updateStatus(sms.id, 'sent', {
        messageId: result.messageId,
        provider: result.provider,
        providerResponse: result.metadata?.rawResponse,
      })

      return {
        id: sms.id,
        status: 'sent',
        messageId: result.messageId,
        provider: result.provider,
        timestamp: new Date(),
      }
    } catch (error) {
      logger.error('Failed to send OTP:', error)

      // Update SMS record with error
      if (sms) {
        await SMS.updateStatus(sms.id, 'failed', {
          error: error.message,
          providerResponse: error.response?.data,
        })
      }

      throw new Error(`Failed to send OTP: ${error.message}`)
    }
  }

  /**
   * Get SMS by ID
   * @param {number} id - SMS ID
   * @returns {Promise<Object>} - SMS details
   */
  async getSMS(id) {
    return SMS.findByPk(id)
  }

  /**
   * Get all SMS messages with pagination
   * @param {number} [page=1] - Page number
   * @param {number} [limit=20] - Items per page
   * @returns {Promise<{data: Array, pagination: Object}>} - Paginated list of SMS messages
   */
  async getAllSMS(page = 1, limit = 20) {
    return SMS.getPaginated({ page, limit })
  }

  /**
   * List all available providers
   * @returns {Array} - List of provider names and their status
   */
  listProviders() {
    return this.providerManager.listProviders()
  }

  /**
   * Set the default provider
   * @param {string} providerName - Name of the provider to set as default
   */
  setDefaultProvider(providerName) {
    this.providerManager.setDefaultProvider(providerName)
  }
}

// Create a singleton instance
const smsService = new SMSService()
module.exports = smsService
