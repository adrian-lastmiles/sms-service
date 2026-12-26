const BaseSMSProvider = require('./base.provider')
const axios = require('axios')
const logger = require('../utils/logger')

/**
 * Faraz SMS Provider
 * Official site: https://farazsms.com
 * API docs: https://docs.farazsms.com
 */
class FarazSMSProvider extends BaseSMSProvider {
  constructor(config = {}) {
    super(config)
    this._validateConfig()
    this.baseUrl = (this.config.baseUrl || 'https://api.farazsms.com').replace(/\/$/, '')
  }

  getName() {
    return 'farazsms'
  }

  /**
   * Send an SMS message.
   * Uses the pattern endpoint when a pattern code is available (OTP / templated messages).
   * Otherwise sends a simple SMS.
   */
  async send(to, message, options = {}) {
    const patternCode = options.patternCode || options.code || this.config.patternCode

    if (
      patternCode &&
      (options.isOtp || options.patternCode || options.code || options.attributes)
    ) {
      return this.sendPattern(to, message, { ...options, patternCode })
    }

    return this.sendSimple(to, message, options)
  }

  /**
   * Send a simple SMS via POST /ws/v1/sms/simple
   */
  async sendSimple(to, message, options = {}) {
    try {
      const recipient = this._normalizeRecipient(to)
      const lineNumber = options.lineNumber || options.sender || this.config.lineNumber

      if (!lineNumber) {
        throw new Error('Faraz SMS requires a line number')
      }

      logger.info(`[FarazSMSProvider] Sending SMS to ${recipient} from ${lineNumber}`)

      const payload = {
        text: message,
        recipients: [recipient],
        line_number: lineNumber,
        number_format: options.numberFormat || this.config.numberFormat || 'english',
      }

      const response = await axios.post(`${this.baseUrl}/ws/v1/sms/simple`, payload, {
        headers: this._headers(),
      })

      return this._buildSendResult(response.data, {
        to: recipient,
        message,
        lineNumber,
        type: 'simple',
      })
    } catch (error) {
      logger.error(`[FarazSMSProvider] Error sending SMS: ${error.message}`)
      throw new Error(`Failed to send SMS via Faraz SMS: ${this._extractErrorMessage(error)}`)
    }
  }

  /**
   * Send a pattern / OTP SMS via POST /ws/v1/sms/pattern
   */
  async sendPattern(to, message, options = {}) {
    try {
      const recipient = this._normalizeRecipient(to)
      const lineNumber = options.lineNumber || options.sender || this.config.lineNumber
      const patternCode = options.patternCode || options.code || this.config.patternCode

      if (!lineNumber) {
        throw new Error('Faraz SMS requires a line number')
      }

      if (!patternCode) {
        throw new Error('Faraz SMS pattern send requires a pattern code')
      }

      logger.info(`[FarazSMSProvider] Sending pattern SMS to ${recipient} from ${lineNumber}`)

      const payload = {
        code: patternCode,
        attributes: this._resolveAttributes(message, options),
        recipient,
        line_number: lineNumber,
        number_format: options.numberFormat || this.config.numberFormat || 'english',
      }

      const response = await axios.post(`${this.baseUrl}/ws/v1/sms/pattern`, payload, {
        headers: this._headers(),
      })

      return this._buildSendResult(response.data, {
        to: recipient,
        message,
        lineNumber,
        type: 'pattern',
        patternCode,
      })
    } catch (error) {
      logger.error(`[FarazSMSProvider] Error sending pattern SMS: ${error.message}`)
      throw new Error(
        `Failed to send pattern SMS via Faraz SMS: ${this._extractErrorMessage(error)}`
      )
    }
  }

  /**
   * Fetch account balance via GET /ws/v1/account/balance
   */
  async getBalance() {
    try {
      logger.info('[FarazSMSProvider] Fetching account balance')

      const response = await axios.get(`${this.baseUrl}/ws/v1/account/balance`, {
        headers: this._headers(),
      })

      const result = response.data || {}

      if (result.status && result.status !== 'success') {
        throw new Error(this._formatApiMessages(result) || 'Unknown error from Faraz SMS')
      }

      return {
        success: true,
        provider: this.getName(),
        balance: result.data?.balanceAmount ?? result.data?.balance ?? result.balance ?? null,
        balanceCount: result.data?.balanceCount ?? null,
        timestamp: new Date().toISOString(),
        metadata: {
          rawResponse: result,
          details: result.data?.details,
        },
      }
    } catch (error) {
      logger.error(`[FarazSMSProvider] Error fetching balance: ${error.message}`)
      throw new Error(`Failed to fetch Faraz SMS balance: ${this._extractErrorMessage(error)}`)
    }
  }

  _headers() {
    return {
      'Api-Key': this.config.apiKey,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    }
  }

  _validateConfig() {
    super._validateConfig()

    if (!this.config.apiKey) {
      throw new Error('Faraz SMS requires an API key in config')
    }
  }

  _normalizeRecipient(phoneNumber) {
    if (!phoneNumber) {
      throw new Error('Recipient phone number is required')
    }

    const digits = String(phoneNumber).replace(/\D/g, '')

    if (digits.startsWith('0098')) {
      return `0${digits.substring(4)}`
    }

    if (digits.startsWith('98') && digits.length === 12) {
      return `0${digits.substring(2)}`
    }

    if (digits.startsWith('9') && digits.length === 10) {
      return `0${digits}`
    }

    return digits.startsWith('0') ? digits : phoneNumber
  }

  _resolveAttributes(message, options = {}) {
    if (options.attributes && typeof options.attributes === 'object') {
      return options.attributes
    }

    if (options.otp) {
      return { var1: String(options.otp) }
    }

    const otpMatch = message ? String(message).match(/\b(\d{4,8})\b/) : null
    if (otpMatch) {
      return { var1: otpMatch[1] }
    }

    return { var1: message }
  }

  _buildSendResult(result, { to, message, lineNumber, type, patternCode }) {
    if (!result || (result.status && result.status !== 'success')) {
      throw new Error(this._formatApiMessages(result) || 'Unknown error from Faraz SMS')
    }

    const data = result.data
    const messageId =
      (data && typeof data === 'object' && (data.id || data.message_id || data.messageId)) ||
      (typeof data === 'number' || typeof data === 'string' ? data : null) ||
      `farazsms-${Date.now()}`

    return {
      success: true,
      provider: this.getName(),
      messageId: String(messageId),
      to,
      message,
      status: (data && data.status) || 'sent',
      timestamp: new Date().toISOString(),
      metadata: {
        lineNumber,
        type,
        patternCode,
        rawResponse: result,
      },
    }
  }

  _formatApiMessages(result) {
    if (!result) {
      return null
    }

    if (typeof result.message === 'string' && result.message) {
      return result.message
    }

    if (typeof result.messages === 'string' && result.messages) {
      return result.messages
    }

    if (Array.isArray(result.messages) && result.messages.length > 0) {
      return result.messages.join(', ')
    }

    if (result.messages && typeof result.messages === 'object') {
      return Object.values(result.messages).flat().filter(Boolean).join(', ')
    }

    return null
  }

  _extractErrorMessage(error) {
    const data = error.response?.data
    return this._formatApiMessages(data) || error.message
  }
}

module.exports = FarazSMSProvider
