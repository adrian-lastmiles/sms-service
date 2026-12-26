/**
 * SMS provider configuration loaded from environment variables.
 * Values are read lazily so tests and runtime can observe current env.
 */
const providersConfig = {
  get defaultProvider() {
    return process.env.DEFAULT_SMS_PROVIDER || null
  },

  farazsms: {
    get apiKey() {
      return process.env.FARAZSMS_API_KEY || ''
    },
    get lineNumber() {
      return process.env.FARAZSMS_LINE_NUMBER || process.env.FARAZSMS_SENDER || ''
    },
    get patternCode() {
      return process.env.FARAZSMS_PATTERN_CODE || ''
    },
    get baseUrl() {
      return process.env.FARAZSMS_BASE_URL || 'https://api.farazsms.com'
    },
    get numberFormat() {
      return process.env.FARAZSMS_NUMBER_FORMAT || 'english'
    },
  },
}

module.exports = providersConfig
