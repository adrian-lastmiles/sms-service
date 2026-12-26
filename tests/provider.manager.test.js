const providerManagerModule = require('../src/services/provider.manager')
const ProviderManager = providerManagerModule.ProviderManager
const FarazSMSProvider = require('../src/providers/farazsms.provider')

jest.mock('axios')
const axios = require('axios')

// Mock provider classes
class MockProvider {
  constructor(config) {
    this.config = config || {}
    this.shouldFail = this.config.shouldFail || false
    this.delay = this.config.delay || 0
  }

  async send(to, message, options = {}) {
    if (this.delay) {
      await new Promise((resolve) => setTimeout(resolve, this.delay))
    }

    if (this.shouldFail) {
      throw new Error('Provider failed to send message')
    }

    return {
      success: true,
      messageId: `msg-${Date.now()}`,
      to,
      message,
      provider: this.getName(),
      metadata: {},
    }
  }

  getName() {
    return this.constructor.name.replace('Provider', '').toLowerCase()
  }
}

describe('ProviderManager', () => {
  let manager
  let provider1
  let provider2

  beforeEach(() => {
    // Create a new manager for each test
    manager = new ProviderManager()

    // Create mock providers
    provider1 = new MockProvider({ name: 'provider1' })
    provider2 = new MockProvider({ name: 'provider2' })

    // Register providers
    manager.registerProvider('provider1', provider1, true)
    manager.registerProvider('provider2', provider2)
  })

  afterEach(() => {
    jest.clearAllMocks()
  })

  describe('registerProvider', () => {
    it('should register a new provider', () => {
      const newProvider = new MockProvider({ name: 'new' })
      manager.registerProvider('new', newProvider)

      expect(manager.listProviders()).toHaveLength(3)
      expect(manager.listProviders().some((p) => p.name === 'new')).toBe(true)
    })

    it('should set as default if isDefault is true', () => {
      const newProvider = new MockProvider({ name: 'new' })
      manager.registerProvider('new', newProvider, true)

      const providers = manager.listProviders()
      const defaultProvider = providers.find((p) => p.isDefault)

      expect(defaultProvider.name).toBe('new')
    })
  })

  describe('sendSMS', () => {
    it('should send SMS using the specified provider', async () => {
      const sendSpy = jest.spyOn(provider1, 'send')

      await manager.sendSMS('+1234567890', 'Test message', {}, 'provider1')

      expect(sendSpy).toHaveBeenCalledWith('+1234567890', 'Test message', {})
    })

    it('should use default provider if none specified', async () => {
      const sendSpy1 = jest.spyOn(provider1, 'send')
      const sendSpy2 = jest.spyOn(provider2, 'send')

      await manager.sendSMS('+1234567890', 'Test message')

      expect(sendSpy1).toHaveBeenCalled()
      expect(sendSpy2).not.toHaveBeenCalled()
    })

    it('should failover to next provider if default fails', async () => {
      // Make provider1 fail
      const failingProvider = new MockProvider({ shouldFail: true })
      manager.registerProvider('failing', failingProvider, true)

      const sendSpy1 = jest.spyOn(failingProvider, 'send')
      const sendSpy2 = jest.spyOn(provider1, 'send')

      await manager.sendSMS('+1234567890', 'Test message')

      expect(sendSpy1).toHaveBeenCalled()
      expect(sendSpy2).toHaveBeenCalled()
    })

    it('should fail if all providers fail', async () => {
      // Make all providers fail
      const failingProvider1 = new MockProvider({ shouldFail: true })
      const failingProvider2 = new MockProvider({ shouldFail: true })

      manager = new ProviderManager()
      manager.registerProvider('fail1', failingProvider1, true)
      manager.registerProvider('fail2', failingProvider2)

      await expect(manager.sendSMS('+1234567890', 'Test message')).rejects.toThrow(
        'All available SMS providers failed to send the message'
      )
    })
  })

  describe('provider selection', () => {
    it('should allow setting default provider', () => {
      manager.setDefaultProvider('provider2')

      const providers = manager.listProviders()
      const defaultProvider = providers.find((p) => p.isDefault)

      expect(defaultProvider.name).toBe('provider2')
    })

    it('should throw if setting non-existent provider as default', () => {
      expect(() => manager.setDefaultProvider('nonexistent')).toThrow(
        "Provider 'nonexistent' not found"
      )
    })
  })

  describe('listProviders', () => {
    it('should return list of all registered providers', () => {
      const providers = manager.listProviders()

      expect(providers).toHaveLength(2)
      expect(providers[0]).toEqual({
        name: 'provider1',
        isDefault: true,
      })
      expect(providers[1]).toEqual({
        name: 'provider2',
        isDefault: false,
      })
    })
  })

  describe('Faraz SMS registration', () => {
    const originalEnv = process.env

    beforeEach(() => {
      process.env = { ...originalEnv }
      jest.clearAllMocks()
    })

    afterEach(() => {
      process.env = originalEnv
    })

    it('should register the Faraz SMS provider and send through the manager', async () => {
      const farazsms = new FarazSMSProvider({
        apiKey: 'test-api-key',
        lineNumber: '3000505',
      })

      manager.registerProvider('farazsms', farazsms, true)

      axios.post.mockResolvedValue({
        data: {
          status: 'success',
          data: { id: 42, type: 'simple', status: 'in-queue' },
        },
      })

      const result = await manager.sendSMS('09120000000', 'Hello Faraz SMS', {}, 'farazsms')

      expect(manager.listProviders().some((p) => p.name === 'farazsms' && p.isDefault)).toBe(true)
      expect(axios.post).toHaveBeenCalledWith(
        'https://api.farazsms.com/ws/v1/sms/simple',
        expect.objectContaining({
          text: 'Hello Faraz SMS',
          recipients: ['09120000000'],
          line_number: '3000505',
        }),
        expect.objectContaining({
          headers: expect.objectContaining({
            'Api-Key': 'test-api-key',
          }),
        })
      )
      expect(result.success).toBe(true)
      expect(result.provider).toBe('farazsms')
      expect(result.messageId).toBe('42')
    })

    it('should initialize Faraz SMS from environment configuration', () => {
      process.env.FARAZSMS_API_KEY = 'env-api-key'
      process.env.FARAZSMS_LINE_NUMBER = '3000505'
      process.env.DEFAULT_SMS_PROVIDER = 'farazsms'

      jest.resetModules()
      const freshConfig = require('../src/config/providers')
      expect(freshConfig.farazsms.apiKey).toBe('env-api-key')

      const freshManager = new ProviderManager()
      freshManager.initializeConfiguredProviders()

      const providers = freshManager.listProviders()
      expect(providers).toEqual([{ name: 'farazsms', isDefault: true }])
    })

    it('should skip Faraz SMS registration when configuration is missing', () => {
      delete process.env.FARAZSMS_API_KEY
      delete process.env.FARAZSMS_LINE_NUMBER
      delete process.env.FARAZSMS_SENDER

      jest.resetModules()
      const freshManager = new ProviderManager()
      freshManager.initializeConfiguredProviders()

      expect(freshManager.listProviders()).toEqual([])
    })
  })
})
