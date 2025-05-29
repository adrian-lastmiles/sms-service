const request = require('supertest')
const express = require('express')
const bodyParser = require('body-parser')
const smsRoutes = require('../src/routes/sms.routes')
const smsService = require('../src/services/sms.service')
const logger = require('../src/utils/logger')

// Mock the SMS service
jest.mock('../src/services/sms.service')

// Create test app
const app = express()
app.use(bodyParser.json())
app.use('/api/sms', smsRoutes)

// Mock logger to prevent console output during tests
jest.mock('../src/utils/logger', () => ({
  info: jest.fn(),
  error: jest.fn(),
  debug: jest.fn(),
  warn: jest.fn(),
}))

describe('SMS Controller Integration Tests', () => {
  beforeEach(() => {
    // Clear all mocks before each test
    jest.clearAllMocks()

    // Setup default mock implementations
    smsService.sendSMS.mockResolvedValue({
      id: 1,
      phone_number: '+1234567890',
      message: 'Test message',
      status: 'sent',
      provider: 'mock',
      created_at: new Date(),
      updated_at: new Date(),
    })

    smsService.sendOTP.mockResolvedValue({
      id: 2,
      phone_number: '+1234567890',
      message: 'Your verification code is: 123456',
      status: 'sent',
      provider: 'mock',
      created_at: new Date(),
      updated_at: new Date(),
    })

    smsService.listProviders.mockReturnValue([
      { name: 'mock', isDefault: true },
      { name: 'twilio', isDefault: false },
    ])

    smsService.getSMS.mockImplementation((id) => ({
      id,
      phone_number: '+1234567890',
      message: 'Test message',
      status: 'sent',
      provider: 'mock',
      created_at: new Date(),
      updated_at: new Date(),
    }))

    smsService.getAllSMS.mockResolvedValue({
      data: [
        {
          id: 1,
          phone_number: '+1234567890',
          message: 'Test message 1',
          status: 'sent',
          provider: 'mock',
          created_at: new Date(),
          updated_at: new Date(),
        },
        {
          id: 2,
          phone_number: '+1987654321',
          message: 'Test message 2',
          status: 'sent',
          provider: 'twilio',
          created_at: new Date(),
          updated_at: new Date(),
        },
      ],
      pagination: {
        total: 2,
        page: 1,
        limit: 10,
        totalPages: 1,
      },
    })
  })

  describe('POST /api/sms/send', () => {
    it('should send an SMS successfully', async () => {
      const smsData = {
        phoneNumber: '+1234567890',
        message: 'Test message',
        provider: 'twilio',
      }

      const response = await request(app).post('/api/sms/send').send(smsData)

      expect(response.status).toBe(200)
      expect(response.body).toHaveProperty('status', 'success')
      expect(response.body).toHaveProperty('message', 'SMS sent successfully')
      expect(smsService.sendSMS).toHaveBeenCalledWith(smsData.phoneNumber, smsData.message, {
        provider: 'twilio',
      })
    })

    it('should return 400 for missing required fields', async () => {
      const response = await request(app).post('/api/sms/send').send({})

      expect(response.status).toBe(400)
      expect(response.body).toHaveProperty('status', 'error')
      expect(response.body).toHaveProperty('message', 'Phone number and message are required')
    })

    it('should return 400 for invalid phone number format', async () => {
      const response = await request(app).post('/api/sms/send').send({
        phoneNumber: 'invalid',
        message: 'Test message',
      })

      expect(response.status).toBe(400)
      expect(response.body).toHaveProperty('status', 'error')
      expect(response.body.message).toContain('Invalid phone number format')
    })
  })

  describe('GET /api/sms/send/otp', () => {
    it('should send an OTP SMS successfully', async () => {
      const queryParams = {
        phoneNumber: '+1234567890',
        otp: '123456',
        provider: 'twilio',
        message: 'Your code is: {{otp}}',
      }

      const response = await request(app).get('/api/sms/send/otp').query(queryParams)

      expect(response.status).toBe(200)
      expect(response.body).toHaveProperty('status', 'success')
      expect(response.body).toHaveProperty('message', 'OTP sent successfully')
      expect(smsService.sendOTP).toHaveBeenCalledWith(queryParams.phoneNumber, queryParams.otp, {
        message: queryParams.message,
        provider: queryParams.provider,
      })
    })

    it('should return 400 for missing required fields', async () => {
      const response = await request(app)
        .get('/api/sms/send/otp')
        .query({ phoneNumber: '+1234567890' })

      expect(response.status).toBe(400)
      expect(response.body).toHaveProperty('status', 'error')
      expect(response.body).toHaveProperty('message', 'Phone number and OTP are required')
    })
  })

  describe('GET /api/sms/providers', () => {
    it('should list all available providers', async () => {
      const response = await request(app).get('/api/sms/providers')

      expect(response.status).toBe(200)
      expect(response.body).toHaveProperty('status', 'success')
      expect(Array.isArray(response.body.data)).toBe(true)
      expect(smsService.listProviders).toHaveBeenCalled()
    })
  })

  describe('POST /api/sms/providers/default', () => {
    it('should set the default provider', async () => {
      const providerData = { provider: 'twilio' }

      const response = await request(app).post('/api/sms/providers/default').send(providerData)

      expect(response.status).toBe(200)
      expect(response.body).toHaveProperty('status', 'success')
      expect(smsService.setDefaultProvider).toHaveBeenCalledWith(providerData.provider)
    })

    it('should return 400 for missing provider', async () => {
      const response = await request(app).post('/api/sms/providers/default').send({})

      expect(response.status).toBe(400)
      expect(response.body).toHaveProperty('status', 'error')
      expect(response.body).toHaveProperty('message', 'Provider name is required')
    })
  })

  describe('GET /api/sms/:id', () => {
    it('should get an SMS by ID', async () => {
      const smsId = 1

      const response = await request(app).get(`/api/sms/${smsId}`)

      expect(response.status).toBe(200)
      expect(response.body).toHaveProperty('status', 'success')
      expect(response.body.data).toHaveProperty('id', smsId)
      expect(smsService.getSMS).toHaveBeenCalledWith(smsId)
    })

    it('should return 400 for invalid ID', async () => {
      const response = await request(app).get('/api/sms/invalid')

      expect(response.status).toBe(400)
      expect(response.body).toHaveProperty('status', 'error')
    })
  })

  describe('GET /api/sms', () => {
    it('should get all SMS messages with pagination', async () => {
      const response = await request(app).get('/api/sms').query({ page: 1, limit: 10 })

      expect(response.status).toBe(200)
      expect(response.body).toHaveProperty('status', 'success')
      expect(Array.isArray(response.body.data)).toBe(true)
      expect(response.body.pagination).toHaveProperty('total')
      expect(smsService.getAllSMS).toHaveBeenCalledWith(1, 10)
    })

    it('should use default pagination values', async () => {
      await request(app).get('/api/sms')

      expect(smsService.getAllSMS).toHaveBeenCalledWith(1, 10)
    })
  })
})
