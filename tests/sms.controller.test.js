const smsController = require('../src/controllers/sms.controller')
const smsService = require('../src/services/sms.service')

// Mock the SMS service
jest.mock('../src/services/sms.service')

describe('SMS Controller', () => {
  let mockRequest
  let mockResponse
  let mockNext

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks()

    // Setup mock request, response and next function
    mockRequest = {}
    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    }
    mockNext = jest.fn()
  })

  describe('sendSMS', () => {
    it('should return 400 if phone number is missing', async () => {
      // Setup
      mockRequest.body = { message: 'Test message' }

      // Execute
      await smsController.sendSMS(mockRequest, mockResponse, mockNext)

      // Assert
      expect(mockResponse.status).toHaveBeenCalledWith(400)
      expect(mockResponse.json).toHaveBeenCalledWith({
        status: 'error',
        message: 'Phone number and message are required',
      })
      expect(smsService.sendSMS).not.toHaveBeenCalled()
    })

    it('should return 400 if message is missing', async () => {
      // Setup
      mockRequest.body = { phoneNumber: '+1234567890' }

      // Execute
      await smsController.sendSMS(mockRequest, mockResponse, mockNext)

      // Assert
      expect(mockResponse.status).toHaveBeenCalledWith(400)
      expect(mockResponse.json).toHaveBeenCalledWith({
        status: 'error',
        message: 'Phone number and message are required',
      })
      expect(smsService.sendSMS).not.toHaveBeenCalled()
    })

    it('should return 400 if phone number format is invalid', async () => {
      // Setup
      mockRequest.body = {
        phoneNumber: 'invalid-number',
        message: 'Test message',
      }

      // Execute
      await smsController.sendSMS(mockRequest, mockResponse, mockNext)

      // Assert
      expect(mockResponse.status).toHaveBeenCalledWith(400)
      expect(mockResponse.json).toHaveBeenCalledWith({
        status: 'error',
        message: 'Invalid phone number format',
      })
      expect(smsService.sendSMS).not.toHaveBeenCalled()
    })

    it('should return 200 if SMS is sent successfully', async () => {
      // Setup
      mockRequest.body = {
        phoneNumber: '+1234567890',
        message: 'Test message',
      }

      const successResult = {
        id: 1,
        phoneNumber: '+1234567890',
        message: 'Test message',
        status: 'sent',
        createdAt: new Date(),
      }

      smsService.sendSMS.mockResolvedValue(successResult)

      // Execute
      await smsController.sendSMS(mockRequest, mockResponse, mockNext)

      // Assert
      expect(smsService.sendSMS).toHaveBeenCalledWith('+1234567890', 'Test message')
      expect(mockResponse.status).toHaveBeenCalledWith(200)
      expect(mockResponse.json).toHaveBeenCalledWith({
        status: 'success',
        message: 'SMS sent successfully',
        data: successResult,
      })
    })

    it('should return 500 if SMS sending fails', async () => {
      // Setup
      mockRequest.body = {
        phoneNumber: '+1234567890',
        message: 'Test message',
      }

      const failureResult = {
        id: 1,
        phoneNumber: '+1234567890',
        message: 'Test message',
        status: 'failed',
        createdAt: new Date(),
      }

      smsService.sendSMS.mockResolvedValue(failureResult)

      // Execute
      await smsController.sendSMS(mockRequest, mockResponse, mockNext)

      // Assert
      expect(smsService.sendSMS).toHaveBeenCalledWith('+1234567890', 'Test message')
      expect(mockResponse.status).toHaveBeenCalledWith(500)
      expect(mockResponse.json).toHaveBeenCalledWith({
        status: 'error',
        message: 'Failed to send SMS',
        data: failureResult,
      })
    })

    it('should call next with error if exception occurs', async () => {
      // Setup
      mockRequest.body = {
        phoneNumber: '+1234567890',
        message: 'Test message',
      }

      const error = new Error('Test error')
      smsService.sendSMS.mockRejectedValue(error)

      // Execute
      await smsController.sendSMS(mockRequest, mockResponse, mockNext)

      // Assert
      expect(smsService.sendSMS).toHaveBeenCalledWith('+1234567890', 'Test message')
      expect(mockNext).toHaveBeenCalledWith(error)
    })
  })

  describe('getSMSById', () => {
    it('should return 400 if ID is invalid', async () => {
      // Setup
      mockRequest.params = { id: 'not-a-number' }

      // Execute
      await smsController.getSMSById(mockRequest, mockResponse, mockNext)

      // Assert
      expect(mockResponse.status).toHaveBeenCalledWith(400)
      expect(mockResponse.json).toHaveBeenCalledWith({
        status: 'error',
        message: 'Valid SMS ID is required',
      })
      expect(smsService.getSMS).not.toHaveBeenCalled()
    })

    it('should return 404 if SMS is not found', async () => {
      // Setup
      mockRequest.params = { id: '123' }
      smsService.getSMS.mockResolvedValue(null)

      // Execute
      await smsController.getSMSById(mockRequest, mockResponse, mockNext)

      // Assert
      expect(smsService.getSMS).toHaveBeenCalledWith(123)
      expect(mockResponse.status).toHaveBeenCalledWith(404)
      expect(mockResponse.json).toHaveBeenCalledWith({
        status: 'error',
        message: 'SMS with ID 123 not found',
      })
    })

    it('should return 200 with SMS data if found', async () => {
      // Setup
      mockRequest.params = { id: '123' }

      const smsData = {
        id: 123,
        phoneNumber: '+1234567890',
        message: 'Test message',
        status: 'sent',
        createdAt: new Date(),
      }

      smsService.getSMS.mockResolvedValue(smsData)

      // Execute
      await smsController.getSMSById(mockRequest, mockResponse, mockNext)

      // Assert
      expect(smsService.getSMS).toHaveBeenCalledWith(123)
      expect(mockResponse.status).toHaveBeenCalledWith(200)
      expect(mockResponse.json).toHaveBeenCalledWith({
        status: 'success',
        data: smsData,
      })
    })
  })

  describe('getAllSMS', () => {
    it('should return paginated SMS data', async () => {
      // Setup
      mockRequest.query = { page: '2', limit: '5' }

      const mockResult = {
        data: [
          { id: 1, phoneNumber: '+1234567890', message: 'Test 1', status: 'sent' },
          { id: 2, phoneNumber: '+0987654321', message: 'Test 2', status: 'failed' },
        ],
        pagination: {
          page: 2,
          limit: 5,
          totalItems: 12,
          totalPages: 3,
        },
      }

      smsService.getAllSMS.mockResolvedValue(mockResult)

      // Execute
      await smsController.getAllSMS(mockRequest, mockResponse, mockNext)

      // Assert
      expect(smsService.getAllSMS).toHaveBeenCalledWith(2, 5)
      expect(mockResponse.status).toHaveBeenCalledWith(200)
      expect(mockResponse.json).toHaveBeenCalledWith({
        status: 'success',
        data: mockResult.data,
        pagination: mockResult.pagination,
      })
    })

    it('should use default pagination if not provided', async () => {
      // Setup
      mockRequest.query = {}

      const mockResult = {
        data: [
          { id: 1, phoneNumber: '+1234567890', message: 'Test 1', status: 'sent' },
          { id: 2, phoneNumber: '+0987654321', message: 'Test 2', status: 'failed' },
        ],
        pagination: {
          page: 1,
          limit: 10,
          totalItems: 2,
          totalPages: 1,
        },
      }

      smsService.getAllSMS.mockResolvedValue(mockResult)

      // Execute
      await smsController.getAllSMS(mockRequest, mockResponse, mockNext)

      // Assert
      expect(smsService.getAllSMS).toHaveBeenCalledWith(1, 10)
      expect(mockResponse.status).toHaveBeenCalledWith(200)
      expect(mockResponse.json).toHaveBeenCalledWith({
        status: 'success',
        data: mockResult.data,
        pagination: mockResult.pagination,
      })
    })
  })
})
