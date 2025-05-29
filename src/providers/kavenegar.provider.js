const BaseSMSProvider = require('./base.provider')
const axios = require('axios')
const logger = require('../utils/logger')

/**
 * Kavenegar SMS Provider
 * Kavenegar is a popular SMS service in Iran
 */
class KavenegarProvider extends BaseSMSProvider {
  constructor(config = {}) {
    super(config)
    this._validateConfig()
    this.baseUrl = 'https://api.kavenegar.com/v1'
  }

  async send(to, message, options = {}) {
    try {
      const sender = options.sender || this.config.sender || '' // Optional sender ID

      logger.info(`[KavenegarProvider] Sending SMS to ${to}${sender ? ` from ${sender}` : ''}`)

      const endpoint = `${this.baseUrl}/${this.config.apiKey}/sms/send.json`

      const params = new URLSearchParams()
      params.append('receptor', to)
      params.append('message', message)

      if (sender) {
        params.append('sender', sender)
      }

      // Add any additional parameters from options
      if (options.kavenegarParams) {
        Object.entries(options.kavenegarParams).forEach(([key, value]) => {
          params.append(key, value)
        })
      }

      const response = await axios.post(endpoint, params, {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
        },
      })

      const result = response.data

      if (result.return?.status !== 200) {
        throw new Error(result.return?.message || 'Unknown error from Kavenegar')
      }

      const entry = result.entries?.[0]

      return {
        success: true,
        provider: this.getName(),
        messageId: entry?.messageid?.toString() || `kvn-${Date.now()}`,
        to,
        message,
        status: entry?.status || 'sent',
        timestamp: new Date().toISOString(),
        metadata: {
          cost: entry?.cost,
          sender: entry?.sender,
          receptor: entry?.receptor,
          message: entry?.message,
          statusText: entry?.statustext,
        },
      }
    } catch (error) {
      logger.error(`[KavenegarProvider] Error sending SMS: ${error.message}`)

      let errorMessage = error.message
      if (error.response?.data?.return?.message) {
        errorMessage = error.response.data.return.message
      }

      throw new Error(`Failed to send SMS via Kavenegar: ${errorMessage}`)
    }
  }

  _validateConfig() {
    super._validateConfig()

    if (!this.config.apiKey) {
      throw new Error('Kavenegar requires an API key in config')
    }
  }
}

module.exports = KavenegarProvider
