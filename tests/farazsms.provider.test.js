const axios = require('axios')
const FarazSMSProvider = require('../src/providers/farazsms.provider')

jest.mock('axios')
jest.mock('../src/utils/logger', () => ({
  info: jest.fn(),
  error: jest.fn(),
  debug: jest.fn(),
  warn: jest.fn(),
}))

describe('FarazSMSProvider', () => {
  const config = {
    apiKey: 'test-api-key',
    lineNumber: '3000505',
    patternCode: 'otp-pattern',
    baseUrl: 'https://api.farazsms.com',
    numberFormat: 'english',
  }

  let provider

  beforeEach(() => {
    jest.clearAllMocks()
    provider = new FarazSMSProvider(config)
  })

  describe('constructor', () => {
    it('should require an API key', () => {
      expect(() => new FarazSMSProvider({})).toThrow('Faraz SMS requires an API key in config')
    })

    it('should use the official Faraz SMS API base URL by default', () => {
      const defaultProvider = new FarazSMSProvider({ apiKey: 'test-api-key' })
      expect(defaultProvider.baseUrl).toBe('https://api.farazsms.com')
    })

    it('should expose the provider name as farazsms', () => {
      expect(provider.getName()).toBe('farazsms')
    })
  })

  describe('sendSimple', () => {
    it('should POST a simple SMS with the official headers and body', async () => {
      axios.post.mockResolvedValue({
        data: {
          status: 'success',
          message: '',
          data: { id: 6976329, type: 'simple', status: 'in-queue' },
        },
      })

      const result = await provider.send('09120000000', 'Hello from Faraz SMS')

      expect(axios.post).toHaveBeenCalledWith(
        'https://api.farazsms.com/ws/v1/sms/simple',
        {
          text: 'Hello from Faraz SMS',
          recipients: ['09120000000'],
          line_number: '3000505',
          number_format: 'english',
        },
        {
          headers: {
            'Api-Key': 'test-api-key',
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
        }
      )

      expect(result).toMatchObject({
        success: true,
        provider: 'farazsms',
        messageId: '6976329',
        to: '09120000000',
        message: 'Hello from Faraz SMS',
        status: 'in-queue',
      })
    })

    it('should normalize +98 numbers to the local 09 format', async () => {
      axios.post.mockResolvedValue({
        data: { status: 'success', data: { id: 11, status: 'in-queue' } },
      })

      await provider.send('+989120000000', 'Normalized')

      expect(axios.post.mock.calls[0][1].recipients).toEqual(['09120000000'])
    })

    it('should use a per-request line number when provided', async () => {
      axios.post.mockResolvedValue({
        data: { status: 'success', data: { id: 12, status: 'in-queue' } },
      })

      await provider.send('09120000000', 'Hello', { lineNumber: '90008361' })

      expect(axios.post.mock.calls[0][1].line_number).toBe('90008361')
    })

    it('should throw when the API returns an error status', async () => {
      axios.post.mockResolvedValue({
        data: { status: 'error', message: 'Invalid API key', data: null },
      })

      await expect(provider.send('09120000000', 'Hello')).rejects.toThrow(
        'Failed to send SMS via Faraz SMS: Invalid API key'
      )
    })

    it('should throw when the HTTP request fails', async () => {
      axios.post.mockRejectedValue({
        message: 'Request failed',
        response: { data: { status: 'error', messages: ['Insufficient credit'] } },
      })

      await expect(provider.send('09120000000', 'Hello')).rejects.toThrow(
        'Failed to send SMS via Faraz SMS: Insufficient credit'
      )
    })

    it('should require a line number', async () => {
      const providerWithoutLine = new FarazSMSProvider({ apiKey: 'test-api-key' })

      await expect(providerWithoutLine.send('09120000000', 'Hello')).rejects.toThrow(
        'Failed to send SMS via Faraz SMS: Faraz SMS requires a line number'
      )
      expect(axios.post).not.toHaveBeenCalled()
    })
  })

  describe('sendPattern', () => {
    it('should POST a pattern SMS for OTP messages', async () => {
      axios.post.mockResolvedValue({
        data: {
          status: 'success',
          data: { id: 88, type: 'pattern', status: 'in-queue' },
        },
      })

      const result = await provider.send('09120000000', 'Your verification code is: 123456', {
        isOtp: true,
      })

      expect(axios.post).toHaveBeenCalledWith(
        'https://api.farazsms.com/ws/v1/sms/pattern',
        {
          code: 'otp-pattern',
          attributes: { var1: '123456' },
          recipient: '09120000000',
          line_number: '3000505',
          number_format: 'english',
        },
        {
          headers: {
            'Api-Key': 'test-api-key',
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
        }
      )

      expect(result.messageId).toBe('88')
      expect(result.metadata.type).toBe('pattern')
    })

    it('should use explicit pattern attributes when provided', async () => {
      axios.post.mockResolvedValue({
        data: { status: 'success', data: { id: 89, status: 'in-queue' } },
      })

      await provider.sendPattern('09120000000', 'ignored', {
        patternCode: 'custom-code',
        attributes: { var1: 'value' },
      })

      expect(axios.post.mock.calls[0][1]).toEqual({
        code: 'custom-code',
        attributes: { var1: 'value' },
        recipient: '09120000000',
        line_number: '3000505',
        number_format: 'english',
      })
    })

    it('should fall back to simple SMS for OTP when no pattern code is configured', async () => {
      const simpleProvider = new FarazSMSProvider({
        apiKey: 'test-api-key',
        lineNumber: '3000505',
      })

      axios.post.mockResolvedValue({
        data: { status: 'success', data: { id: 90, status: 'in-queue' } },
      })

      await simpleProvider.send('09120000000', 'Your verification code is: 123456', {
        isOtp: true,
      })

      expect(axios.post.mock.calls[0][0]).toBe('https://api.farazsms.com/ws/v1/sms/simple')
    })
  })

  describe('getBalance', () => {
    it('should GET the account balance with the official headers', async () => {
      axios.get.mockResolvedValue({
        data: {
          status: 'success',
          message: '',
          data: {
            balanceAmount: 150000,
            balanceCount: 320,
            details: [{ count: 320, rate: 450, amount: 150000 }],
          },
        },
      })

      const result = await provider.getBalance()

      expect(axios.get).toHaveBeenCalledWith('https://api.farazsms.com/ws/v1/account/balance', {
        headers: {
          'Api-Key': 'test-api-key',
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
      })

      expect(result).toMatchObject({
        success: true,
        provider: 'farazsms',
        balance: 150000,
        balanceCount: 320,
      })
    })

    it('should throw when the balance request fails', async () => {
      axios.get.mockRejectedValue({
        message: 'Unauthorized',
        response: { data: { status: 'error', message: 'Invalid API key' } },
      })

      await expect(provider.getBalance()).rejects.toThrow(
        'Failed to fetch Faraz SMS balance: Invalid API key'
      )
    })
  })
})
