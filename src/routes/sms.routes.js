const express = require('express')
const smsController = require('../controllers/sms.controller')

const router = express.Router()

// SMS Operations
/**
 * @route POST /api/sms/send
 * @desc Send a new SMS message
 * @access Public
 * @body {string} phoneNumber - Recipient's phone number (E.164 format)
 * @body {string} message - Message content
 * @body {string} [provider] - Optional provider name
 * @body {object} [providerOptions] - Provider-specific options
 */
router.post('/send', smsController.sendSMS)

/**
 * @route GET /api/sms/send/otp
 * @desc Send an OTP SMS
 * @access Public
 * @query {string} phoneNumber - Recipient's phone number (E.164 format)
 * @query {string} otp - The OTP code to send
 * @query {string} [provider] - Optional provider name
 * @query {string} [providerOptions] - JSON string of provider-specific options
 * @query {string} [message] - Custom OTP message (optional)
 */
router.get('/send/otp', smsController.sendOTPSms)

// Provider Management
/**
 * @route GET /api/sms/providers
 * @desc List all available SMS providers
 * @access Public
 */
router.get('/providers', smsController.listProviders)

/**
 * @route POST /api/sms/providers/default
 * @desc Set the default SMS provider
 * @access Public
 * @body {string} provider - Name of the provider to set as default
 */
router.post('/providers/default', smsController.setDefaultProvider)

// SMS History
/**
 * @route GET /api/sms/:id
 * @desc Get a specific SMS by ID
 * @access Public
 * @param {string} id - SMS ID
 */
router.get('/:id', smsController.getSMSById)

/**
 * @route GET /api/sms
 * @desc Get all SMS messages with pagination
 * @access Public
 * @query {number} [page=1] - Page number
 * @query {number} [limit=10] - Items per page
 */
router.get('/', smsController.getAllSMS)

module.exports = router
