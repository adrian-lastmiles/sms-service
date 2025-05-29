const smsService = require('../services/sms.service')
const logger = require('../utils/logger')

/**
 * SMS Controller - Handles HTTP requests related to SMS operations
 */
class SMSController {
  /**
   * Send an SMS
   * @param {object} req - Express request object
   * @param {object} res - Express response object
   * @param {function} next - Express next middleware function
   */
  async sendSMS(req, res, next) {
    try {
      const { phoneNumber, message, provider, providerOptions } = req.body

      // Validate request
      if (!phoneNumber || !message) {
        return res.status(400).json({
          status: 'error',
          message: 'Phone number and message are required',
        })
      }

      // Validate phone number format (simple validation)
      const phoneRegex = /^\+?[1-9]\d{1,14}$/
      if (!phoneRegex.test(phoneNumber)) {
        return res.status(400).json({
          status: 'error',
          message: 'Invalid phone number format. Use E.164 format (e.g., +1234567890)',
        })
      }

      // Prepare options
      const options = {}
      if (provider) options.provider = provider
      if (providerOptions) options.providerOptions = providerOptions

      // Send SMS using the service
      const result = await smsService.sendSMS(phoneNumber, message, options)

      return res.status(200).json({
        status: 'success',
        message: 'SMS sent successfully',
        data: result,
      })
    } catch (error) {
      logger.error(`Error in sendSMS controller: ${error.message}`)
      next(error)
    }
  }

  /**
   * Send an OTP SMS
   * @param {object} req - Express request object
   * @param {object} res - Express response object
   * @param {function} next - Express next middleware function
   */
  async sendOTPSms(req, res, next) {
    try {
      const { phoneNumber, otp, provider, providerOptions, message } = req.query

      // Validate request
      if (!phoneNumber || !otp) {
        return res.status(400).json({
          status: 'error',
          message: 'Phone number and OTP are required',
        })
      }

      // Validate phone number format
      const phoneRegex = /^\+?[1-9]\d{1,14}$/
      if (!phoneRegex.test(phoneNumber)) {
        return res.status(400).json({
          status: 'error',
          message: 'Invalid phone number format. Use E.164 format (e.g., +1234567890)',
        })
      }

      // Prepare options
      const options = { message }
      if (provider) options.provider = provider
      if (providerOptions) {
        options.providerOptions =
          typeof providerOptions === 'string' ? JSON.parse(providerOptions) : providerOptions
      }

      // Send OTP SMS using the service
      const result = await smsService.sendOTP(phoneNumber, otp, options)

      return res.status(200).json({
        status: 'success',
        message: 'OTP sent successfully',
        data: {
          phoneNumber: result.phone_number,
          messageId: result.id,
          status: result.status,
          provider: result.provider,
          timestamp: result.updatedAt || new Date().toISOString(),
        },
      })
    } catch (error) {
      logger.error(`Error in sendOTPSms controller: ${error.message}`)

      // Handle JSON parse errors specifically
      if (error instanceof SyntaxError) {
        return res.status(400).json({
          status: 'error',
          message: 'Invalid providerOptions JSON format',
        })
      }

      next(error)
    }
  }

  /**
   * Get SMS by ID
   * @param {object} req - Express request object
   * @param {object} res - Express response object
   * @param {function} next - Express next middleware function
   */
  async getSMSById(req, res, next) {
    try {
      const { id } = req.params

      if (!id || isNaN(id)) {
        return res.status(400).json({
          status: 'error',
          message: 'Valid SMS ID is required',
        })
      }

      const sms = await smsService.getSMS(parseInt(id, 10))

      if (!sms) {
        return res.status(404).json({
          status: 'error',
          message: `SMS with ID ${id} not found`,
        })
      }

      return res.status(200).json({
        status: 'success',
        data: sms,
      })
    } catch (error) {
      logger.error(`Error in getSMSById controller: ${error.message}`)
      next(error)
    }
  }

  /**
   * Get all SMS messages with pagination
   * @param {object} req - Express request object
   * @param {object} res - Express response object
   * @param {function} next - Express next middleware function
   */
  async getAllSMS(req, res, next) {
    try {
      const page = parseInt(req.query.page, 10) || 1
      const limit = parseInt(req.query.limit, 10) || 10

      const result = await smsService.getAllSMS(page, limit)

      return res.status(200).json({
        status: 'success',
        data: result.data,
        pagination: result.pagination,
      })
    } catch (error) {
      logger.error(`Error in getAllSMS controller: ${error.message}`)
      next(error)
    }
  }

  /**
   * List all available SMS providers
   * @param {object} req - Express request object
   * @param {object} res - Express response object
   * @param {function} next - Express next middleware function
   */
  async listProviders(req, res, next) {
    try {
      const providers = smsService.listProviders()
      return res.status(200).json({
        status: 'success',
        data: providers,
      })
    } catch (error) {
      logger.error(`Error in listProviders controller: ${error.message}`)
      next(error)
    }
  }

  /**
   * Set the default SMS provider
   * @param {object} req - Express request object
   * @param {object} res - Express response object
   * @param {function} next - Express next middleware function
   */
  async setDefaultProvider(req, res, next) {
    try {
      const { provider } = req.body

      if (!provider) {
        return res.status(400).json({
          status: 'error',
          message: 'Provider name is required',
        })
      }

      smsService.setDefaultProvider(provider)

      return res.status(200).json({
        status: 'success',
        message: `Default provider set to: ${provider}`,
      })
    } catch (error) {
      logger.error(`Error in setDefaultProvider controller: ${error.message}`)
      next(error)
    }
  }
}

module.exports = new SMSController()
