const logger = require('../utils/logger')

/**
 * Manages multiple SMS providers with failover support
 */
class ProviderManager {
  constructor() {
    this.providers = new Map()
    this.defaultProvider = null
  }

  /**
   * Register a new provider
   * @param {string} name - Provider name
   * @param {BaseSMSProvider} provider - Provider instance
   * @param {boolean} isDefault - Whether this should be the default provider
   */
  registerProvider(name, provider, isDefault = false) {
    if (this.providers.has(name)) {
      logger.warn(`Provider '${name}' is already registered and will be replaced`)
    }

    this.providers.set(name, provider)

    if (isDefault || this.providers.size === 1) {
      this.defaultProvider = name
      logger.info(`Default provider set to: ${name}`)
    }

    logger.info(`Registered provider: ${name}`)
    return this
  }

  /**
   * Get a provider by name
   * @param {string} name - Provider name
   * @returns {BaseSMSProvider}
   */
  getProvider(name) {
    const provider = this.providers.get(name)
    if (!provider) {
      throw new Error(`Provider '${name}' not found`)
    }
    return provider
  }

  /**
   * Get the default provider
   * @returns {BaseSMSProvider}
   */
  getDefaultProvider() {
    if (!this.defaultProvider) {
      throw new Error('No default provider set')
    }
    return this.getProvider(this.defaultProvider)
  }

  /**
   * Set the default provider
   * @param {string} name - Provider name
   */
  setDefaultProvider(name) {
    if (!this.providers.has(name)) {
      throw new Error(`Provider '${name}' not found`)
    }
    this.defaultProvider = name
    logger.info(`Default provider changed to: ${name}`)
  }

  /**
   * Send SMS using the specified provider or default provider
   * @param {string} to - Recipient phone number
   * @param {string} message - Message content
   * @param {object} options - Additional options
   * @param {string} [providerName] - Optional provider name
   * @returns {Promise<object>} - Result of the send operation
   */
  async sendSMS(to, message, options = {}, providerName) {
    let provider

    if (providerName) {
      // Use the specified provider
      provider = this.getProvider(providerName)
      return this._sendWithProvider(provider, to, message, options)
    }

    // Try default provider first
    try {
      provider = this.getDefaultProvider()
      return await this._sendWithProvider(provider, to, message, options)
    } catch (error) {
      logger.error(`Failed to send with default provider '${provider.getName()}': ${error.message}`)

      // If we have other providers, try them in sequence
      if (this.providers.size > 1) {
        logger.info('Attempting failover to other providers...')

        for (const [name, altProvider] of this.providers.entries()) {
          if (name === this.defaultProvider) continue

          try {
            logger.info(`Trying provider: ${name}`)
            return await this._sendWithProvider(altProvider, to, message, options)
          } catch (err) {
            logger.error(`Failed to send with provider '${name}': ${err.message}`)
            // Continue to next provider
          }
        }
      }

      // If we get here, all providers failed
      throw new Error('All available SMS providers failed to send the message')
    }
  }

  /**
   * Send SMS with a specific provider
   * @private
   */
  async _sendWithProvider(provider, to, message, options) {
    const startTime = Date.now()
    const providerName = provider.getName()

    try {
      logger.debug(`Sending SMS via ${providerName} to ${to}`)
      const result = await provider.send(to, message, options)

      logger.info(`SMS sent successfully via ${providerName} in ${Date.now() - startTime}ms`)
      return {
        ...result,
        provider: providerName,
        timestamp: new Date().toISOString(),
        metadata: {
          ...result.metadata,
          executionTimeMs: Date.now() - startTime,
        },
      }
    } catch (error) {
      logger.error(`Error sending SMS via ${providerName}: ${error.message}`)
      throw error
    }
  }

  /**
   * Get list of all registered providers
   * @returns {Array<{name: string, isDefault: boolean}>}
   */
  listProviders() {
    return Array.from(this.providers.entries()).map(([name]) => ({
      name,
      isDefault: name === this.defaultProvider,
    }))
  }

  /**
   * Register providers that have complete environment configuration.
   * Currently registers Faraz SMS when FARAZSMS_API_KEY and a line number are set.
   */
  initializeConfiguredProviders() {
    const providersConfig = require('../config/providers')
    const farazsms = providersConfig.farazsms || {}

    if (farazsms.apiKey && farazsms.lineNumber) {
      const FarazSMSProvider = require('../providers/farazsms.provider')
      const isDefault = providersConfig.defaultProvider === 'farazsms'
      this.registerProvider(
        'farazsms',
        new FarazSMSProvider({
          apiKey: farazsms.apiKey,
          lineNumber: farazsms.lineNumber,
          patternCode: farazsms.patternCode,
          baseUrl: farazsms.baseUrl,
          numberFormat: farazsms.numberFormat,
        }),
        isDefault
      )
    } else {
      logger.info('Skipping Faraz SMS provider due to missing configuration')
    }

    return this
  }
}

// Create a singleton instance
const providerManager = new ProviderManager()

module.exports = providerManager
module.exports.ProviderManager = ProviderManager
