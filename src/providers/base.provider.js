/**
 * Base SMS Provider Interface
 * All SMS providers should implement this interface
 */
class BaseSMSProvider {
  /**
   * Initialize the provider with configuration
   * @param {object} config - Provider-specific configuration
   */
  constructor(config = {}) {
    if (this.constructor === BaseSMSProvider) {
      throw new Error('BaseSMSProvider is an abstract class and cannot be instantiated directly.')
    }
    this.config = config
  }

  /**
   * Send an SMS message
   * @param {string} to - Recipient phone number
   * @param {string} message - Message content
   * @param {object} options - Additional options
   * @returns {Promise<object>} - Result of the send operation
   */
  async send(to, message, options = {}) {
    throw new Error("Method 'send()' must be implemented.")
  }

  /**
   * Get the name of the provider
   * @returns {string} - Provider name
   */
  getName() {
    return this.constructor.name.replace('Provider', '')
  }

  /**
   * Validate the provider configuration
   * @protected
   */
  _validateConfig() {
    if (!this.config) {
      throw new Error('Provider configuration is required')
    }
  }
}

module.exports = BaseSMSProvider
