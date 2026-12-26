const logger = require('../utils/logger')
const smsModel = require('../models/sms.model')
const providerManager = require('./provider.manager')
const MockSMSProvider = require('../providers/mock.provider')

// Load providers based on configuration
class SMSService {
  constructor() {
    this.initializeProviders()
  }

  /**
   * Initialize SMS providers from configuration
   */
  initializeProviders() {
    try {
      // Register the mock provider by default (for testing)
      if (typeof providerManager.initializeConfiguredProviders === 'function') {
        providerManager.initializeConfiguredProviders()
      }

      const registeredProviders =
        typeof providerManager.listProviders === 'function' ? providerManager.listProviders() : []

      logger.info(
        `Initialized SMS providers: ${(registeredProviders || []).map((p) => p.name).join(', ')}`
      )
    } catch (error) {
      logger.error(`Failed to initialize SMS providers: ${error.message}`)
      throw error
    }
  }

  /**
   * Send an SMS message using the specified provider or the default one
   * @param {string} phoneNumber - The recipient's phone number
   * @param {string} message - The message content
   * @param {object} options - Additional options
   * @param {string} [options.provider] - Optional provider name
   * @returns {Promise<object>} - The sent SMS details
   */
  async sendSMS(phoneNumber, message, options = {}) {
    const startTime = Date.now()
    let smsRecord

    try {
      // First, save the SMS to the database
      smsRecord = await smsModel.createSMS(phoneNumber, message)

      logger.info(
        `Sending SMS to ${phoneNumber}${options.provider ? ` via ${options.provider}` : ''}`
      )

      // Send the SMS using the provider manager
      const result = await providerManager.sendSMS(
        phoneNumber,
        message,
        options.providerOptions || {},
        options.provider
      )

      // Update the status based on the sending result
      await smsModel.updateSMSStatus(smsRecord.id, 'sent')

      logger.info(`SMS sent successfully to ${phoneNumber} in ${Date.now() - startTime}ms`)

      return {
        ...smsRecord.toJSON(),
        status: 'sent',
        provider: result.provider,
        metadata: {
          ...result.metadata,
          messageId: result.messageId,
        },
        updatedAt: new Date(),
      }
    } catch (error) {
      const errorMessage = error.message || 'Unknown error'
      logger.error(`Error sending SMS to ${phoneNumber}: ${errorMessage}`)

      // Update status to failed if we have a record
      if (smsRecord) {
        try {
          await smsModel.updateSMSStatus(smsRecord.id, 'failed')
        } catch (updateError) {
          logger.error(`Failed to update SMS status to failed: ${updateError.message}`)
        }
      }

      throw new Error(`Failed to send SMS: ${errorMessage}`)
    }
  }

  /**
   * Send an OTP SMS message
   * @param {string} phoneNumber - The recipient's phone number
   * @param {string} otp - The OTP code
   * @param {object} options - Additional options
   * @returns {Promise<object>} - The sent SMS details
   */
  async sendOTP(phoneNumber, otp, options = {}) {
    // You can customize the OTP message format here
    const message = options.message || `Your verification code is: ${otp}`

    // Add OTP-specific options
    const otpOptions = {
      ...options,
      providerOptions: {
        ...options.providerOptions,
        // Some providers have special handling for OTP messages
        isOtp: true,
        otpLength: otp.length,
      },
    }

    return this.sendSMS(phoneNumber, message, otpOptions)
  }

  /**
   * Get SMS by ID
   * @param {number} id - The SMS ID
   * @returns {Promise<object>} - The SMS details
   */
  async getSMS(id) {
    return smsModel.getSMSById(id)
  }

  /**
   * Get all SMS messages with pagination
   * @param {number} page - Page number
   * @param {number} limit - Items per page
   * @returns {Promise<object>} - Paginated SMS messages
   */
  async getAllSMS(page = 1, limit = 10) {
    return smsModel.getAllSMS(page, limit)
  }

  /**
   * Get list of available providers
   * @returns {Array<{name: string, isDefault: boolean}>}
   */
  listProviders() {
    return providerManager.listProviders()
  }

  /**
   * Set the default provider
   * @param {string} providerName - Name of the provider to set as default
   */
  setDefaultProvider(providerName) {
    providerManager.setDefaultProvider(providerName)
  }
}

// Export a singleton instance
module.exports = new SMSService()
