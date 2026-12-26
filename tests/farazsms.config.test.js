describe('Faraz SMS provider config', () => {
  const originalEnv = process.env

  beforeEach(() => {
    jest.resetModules()
    process.env = { ...originalEnv }
  })

  afterEach(() => {
    process.env = originalEnv
  })

  it('should default to the official Faraz SMS API base URL', () => {
    delete process.env.FARAZSMS_BASE_URL
    const providersConfig = require('../src/config/providers')

    expect(providersConfig.farazsms.baseUrl).toBe('https://api.farazsms.com')
    expect(providersConfig.farazsms.numberFormat).toBe('english')
  })

  it('should read Faraz SMS credentials from the environment', () => {
    process.env.FARAZSMS_API_KEY = 'abc123'
    process.env.FARAZSMS_LINE_NUMBER = '3000505'
    process.env.FARAZSMS_PATTERN_CODE = 'otp-pattern'
    process.env.DEFAULT_SMS_PROVIDER = 'farazsms'

    const providersConfig = require('../src/config/providers')

    expect(providersConfig.defaultProvider).toBe('farazsms')
    expect(providersConfig.farazsms).toMatchObject({
      apiKey: 'abc123',
      lineNumber: '3000505',
      patternCode: 'otp-pattern',
    })
  })
})
