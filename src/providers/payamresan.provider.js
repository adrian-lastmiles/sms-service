const axios = require('axios')
const BaseProvider = require('./base.provider')

/**
 * Payam-Resan SMS Provider
 * Documentation: https://doc.sms-webservice.com/
 */
class PayamResanProvider extends BaseProvider {
  /**
   * Initialize the Payam-Resan provider
   * @param {Object} config - Configuration object
   * @param {string} config.apiKey - Payam-Resan API key
   * @param {string} [config.sender] - Default sender number or name
   * @param {string} [config.baseUrl] - API base URL (default: https://sms-webservice.com/v2/send)
   */
  constructor(config = {}) {
    super('payamresan')

    if (!config.apiKey) {
      throw new Error('PayamResanProvider requires an API key')
    }

    this.config = {
      baseUrl: 'https://sms-webservice.com/v2/send',
      ...config,
    }

    this.httpClient = axios.create({
      baseURL: this.config.baseUrl,
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
    })
  }

  /**
   * Send an SMS message
   * @param {string} to - Recipient phone number (E.164 format)
   * @param {string} message - Message content
   * @param {Object} [options] - Additional options
   * @param {string} [options.sender] - Sender ID or number
   * @param {boolean} [options.isFlash] - Whether to send as flash SMS
   * @returns {Promise<Object>} - Result of the send operation
   */
  async send(to, message, options = {}) {
    try {
      // Clean and validate phone number
      const phoneNumber = this.normalizePhoneNumber(to)
      if (!phoneNumber) {
        throw new Error('Invalid phone number format')
      }

      // Prepare request payload
      const payload = {
        username: this.config.apiKey,
        password: this.config.apiKey, // Some providers use same value for both
        to: phoneNumber,
        text: message,
        from: options.sender || this.config.sender,
        isFlash: options.isFlash || false,
      }

      // Make the API request
      const response = await this.httpClient.post('', payload)

      // Handle response
      if (response.data && response.data.Result === 'OK') {
        return {
          success: true,
          messageId: response.data.MessageID,
          to: phoneNumber,
          message: message,
          provider: this.getName(),
          metadata: {
            rawResponse: response.data,
          },
        }
      } else {
        throw new Error(response.data?.Error || 'Failed to send SMS')
      }
    } catch (error) {
      const errorMessage = error.response?.data?.Error || error.message
      throw new Error(`PayamResanProvider error: ${errorMessage}`)
    }
  }

  /**
   * Normalize phone number to E.164 format
   * @private
   */
  normalizePhoneNumber(phoneNumber) {
    // Remove all non-digit characters
    const digits = phoneNumber.replace(/\D/g, '')

    // Handle international numbers (starting with + or 00)
    if (digits.startsWith('00')) {
      return `+${digits.substring(2)}`
    }

    // Handle local numbers (assuming Iran +98)
    if (digits.startsWith('0')) {
      return `+98${digits.substring(1)}`
    }

    // Assume it's already in E.164 format
    return digits.startsWith('+') ? digits : `+${digits}`
  }

  /**
   * Get provider name
   * @returns {string}
   */
  getName() {
    return 'payamresan'
  }

  /**
   * Get provider configuration
   * @returns {Object}
   */
  getConfig() {
    return {
      name: this.getName(),
      hasApiKey: true,
      supportsUnicode: true,
      maxMessageLength: 1000,
      maxRecipients: 100,
    }
  }
}

module.exports = PayamResanProvider
