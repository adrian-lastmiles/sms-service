const smsService = require('../src/services/sms.service')
const smsModel = require('../src/models/sms.model')

// Mock the SMS model
jest.mock('../src/models/sms.model')

describe('SMS Service', () => {
  beforeEach(() => {
    // Clear all mocks before each test
    jest.clearAllMocks()
  })

  describe('sendSMS', () => {
    it('should successfully send an SMS and update status to sent', async () => {
      // Mock data
      const phoneNumber = '+1234567890'
      const message = 'Test message'
      const smsRecord = {
        id: 1,
        phoneNumber,
        message,
        status: 'pending',
        createdAt: new Date(),
      }

      // Mock implementation
      smsModel.createSMS.mockResolvedValue(smsRecord)
      smsModel.updateSMSStatus.mockResolvedValue(true)

      // Mock the private method to always return success
      const originalMethod = smsService._sendSMSToProvider
      smsService._sendSMSToProvider = jest.fn().mockResolvedValue(true)

      // Call the service method
      const result = await smsService.sendSMS(phoneNumber, message)

      // Assertions
      expect(smsModel.createSMS).toHaveBeenCalledWith(phoneNumber, message)
      expect(smsService._sendSMSToProvider).toHaveBeenCalledWith(phoneNumber, message)
      expect(smsModel.updateSMSStatus).toHaveBeenCalledWith(1, 'sent')
      expect(result).toEqual({
        ...smsRecord,
        status: 'sent',
      })

      // Restore the original method
      smsService._sendSMSToProvider = originalMethod
    })

    it('should handle failure when sending SMS and update status to failed', async () => {
      // Mock data
      const phoneNumber = '+1234567890'
      const message = 'Test message'
      const smsRecord = {
        id: 1,
        phoneNumber,
        message,
        status: 'pending',
        createdAt: new Date(),
      }

      // Mock implementation
      smsModel.createSMS.mockResolvedValue(smsRecord)
      smsModel.updateSMSStatus.mockResolvedValue(true)

      // Mock the private method to simulate failure
      const originalMethod = smsService._sendSMSToProvider
      smsService._sendSMSToProvider = jest.fn().mockResolvedValue(false)

      // Call the service method
      const result = await smsService.sendSMS(phoneNumber, message)

      // Assertions
      expect(smsModel.createSMS).toHaveBeenCalledWith(phoneNumber, message)
      expect(smsService._sendSMSToProvider).toHaveBeenCalledWith(phoneNumber, message)
      expect(smsModel.updateSMSStatus).toHaveBeenCalledWith(1, 'failed')
      expect(result).toEqual({
        ...smsRecord,
        status: 'failed',
      })

      // Restore the original method
      smsService._sendSMSToProvider = originalMethod
    })

    it('should throw an error when database operations fail', async () => {
      // Mock data
      const phoneNumber = '+1234567890'
      const message = 'Test message'
      const error = new Error('Database error')

      // Mock implementation to simulate database error
      smsModel.createSMS.mockRejectedValue(error)

      // Call the service method and expect it to throw
      await expect(smsService.sendSMS(phoneNumber, message)).rejects.toThrow(
        'Failed to send SMS: Database error'
      )

      // Verify that createSMS was called but updateSMSStatus was not
      expect(smsModel.createSMS).toHaveBeenCalledWith(phoneNumber, message)
      expect(smsModel.updateSMSStatus).not.toHaveBeenCalled()
    })
  })

  describe('getSMS', () => {
    it('should return an SMS by ID', async () => {
      // Mock data
      const smsId = 1
      const smsRecord = {
        id: smsId,
        phoneNumber: '+1234567890',
        message: 'Test message',
        status: 'sent',
        createdAt: new Date(),
      }

      // Mock implementation
      smsModel.getSMSById.mockResolvedValue(smsRecord)

      // Call the service method
      const result = await smsService.getSMS(smsId)

      // Assertions
      expect(smsModel.getSMSById).toHaveBeenCalledWith(smsId)
      expect(result).toEqual(smsRecord)
    })
  })

  describe('getAllSMS', () => {
    it('should return paginated SMS messages', async () => {
      // Mock data
      const page = 1
      const limit = 10
      const mockResult = {
        data: [
          {
            id: 1,
            phoneNumber: '+1234567890',
            message: 'Test message 1',
            status: 'sent',
            createdAt: new Date(),
          },
          {
            id: 2,
            phoneNumber: '+0987654321',
            message: 'Test message 2',
            status: 'pending',
            createdAt: new Date(),
          },
        ],
        pagination: {
          page,
          limit,
          totalItems: 2,
          totalPages: 1,
        },
      }

      // Mock implementation
      smsModel.getAllSMS.mockResolvedValue(mockResult)

      // Call the service method
      const result = await smsService.getAllSMS(page, limit)

      // Assertions
      expect(smsModel.getAllSMS).toHaveBeenCalledWith(page, limit)
      expect(result).toEqual(mockResult)
    })
  })
})
