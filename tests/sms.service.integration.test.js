const smsService = require('../src/services/sms.service')
const smsModel = require('../src/models/sms.model')
const providerManager = require('../src/services/provider.manager')
const MockSMSProvider = require('../src/providers/mock.provider')

// Mock the database model
jest.mock('../src/models/sms.model')

// Mock the provider manager
jest.mock('../src/services/provider.manager')

describe('SMSService Integration Tests', () => {
  let mockProvider

  beforeEach(() => {
    // Clear all mocks
    jest.clearAllMocks()

    // Create a mock provider
    mockProvider = new MockSMSProvider()

    // Reset the provider manager mock
    providerManager.sendSMS.mockImplementation(async (to, message, options, providerName) => {
      return {
        success: true,
        messageId: `msg-${Date.now()}`,
        to,
        message,
        provider: providerName || 'mock',
        metadata: {},
      }
    })

    providerManager.listProviders.mockReturnValue([
      { name: 'mock', isDefault: true },
      { name: 'twilio', isDefault: false },
    ])

    // Mock the database model methods
    smsModel.createSMS.mockImplementation(async (phoneNumber, message) => ({
      id: 1,
      phone_number: phoneNumber,
      message,
      status: 'pending',
      created_at: new Date(),
      updated_at: new Date(),
    }))

    smsModel.updateSMSStatus.mockResolvedValue(true)

    // Reset the singleton instance for testing
    const SMSService = require('../src/services/sms.service')
    SMSService.instance = null
  })

  describe('sendSMS', () => {
    it('should send an SMS using the default provider', async () => {
      // Arrange
      const phoneNumber = '+1234567890'
      const message = 'Test message'

      // Act
      const result = await smsService.sendSMS(phoneNumber, message)

      // Assert
      expect(smsModel.createSMS).toHaveBeenCalledWith(phoneNumber, message)
      expect(providerManager.sendSMS).toHaveBeenCalledWith(phoneNumber, message, {}, undefined)
      expect(smsModel.updateSMSStatus).toHaveBeenCalledWith(1, 'sent')
      expect(result.status).toBe('sent')
      expect(result.provider).toBe('mock')
    })

    it('should send an SMS using a specific provider', async () => {
      // Arrange
      const phoneNumber = '+1234567890'
      const message = 'Test message'
      const provider = 'twilio'

      // Act
      const result = await smsService.sendSMS(phoneNumber, message, { provider })

      // Assert
      expect(providerManager.sendSMS).toHaveBeenCalledWith(phoneNumber, message, {}, provider)
      expect(result.provider).toBe(provider)
    })

    it('should handle provider failure and update status', async () => {
      // Arrange
      const phoneNumber = '+1234567890'
      const message = 'Test message'
      const error = new Error('Provider failed')

      // Make the provider fail
      providerManager.sendSMS.mockRejectedValueOnce(error)

      // Act & Assert
      await expect(smsService.sendSMS(phoneNumber, message)).rejects.toThrow(
        'Failed to send SMS: All available SMS providers failed to send the message'
      )

      expect(smsModel.updateSMSStatus).toHaveBeenCalledWith(expect.any(Number), 'failed')
    })
  })

  describe('sendOTP', () => {
    it('should send an OTP SMS with default message', async () => {
      // Arrange
      const phoneNumber = '+1234567890'
      const otp = '123456'

      // Act
      const result = await smsService.sendOTP(phoneNumber, otp)

      // Assert
      expect(providerManager.sendSMS).toHaveBeenCalledWith(
        phoneNumber,
        `Your verification code is: ${otp}`,
        {
          isOtp: true,
          otpLength: 6,
        },
        undefined
      )
      expect(result.status).toBe('sent')
    })

    it('should send an OTP SMS with custom message', async () => {
      // Arrange
      const phoneNumber = '+1234567890'
      const otp = '123456'
      const customMessage = 'Your code is: {{otp}}'

      // Act
      const result = await smsService.sendOTP(phoneNumber, otp, {
        message: customMessage,
        provider: 'twilio',
      })

      // Assert
      expect(providerManager.sendSMS).toHaveBeenCalledWith(
        phoneNumber,
        `Your code is: ${otp}`,
        {
          isOtp: true,
          otpLength: 6,
        },
        'twilio'
      )
      expect(result.status).toBe('sent')
    })
  })

  describe('provider management', () => {
    it('should list all available providers', () => {
      // Act
      const providers = smsService.listProviders()

      // Assert
      expect(providers).toHaveLength(2)
      expect(providers[0]).toEqual({
        name: 'mock',
        isDefault: true,
      })
    })

    it('should set default provider', () => {
      // Arrange
      const setDefaultSpy = jest.spyOn(providerManager, 'setDefaultProvider')

      // Act
      smsService.setDefaultProvider('twilio')

      // Assert
      expect(setDefaultSpy).toHaveBeenCalledWith('twilio')
    })
  })
})
