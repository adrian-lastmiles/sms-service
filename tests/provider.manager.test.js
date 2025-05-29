const ProviderManager = require('../src/services/provider.manager')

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
})
