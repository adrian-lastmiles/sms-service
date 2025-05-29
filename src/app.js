const express = require('express')
const smsRoutes = require('./routes/sms.routes')
const logger = require('./utils/logger')

const app = express()

// Middleware
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

// Request logging middleware
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.url}`)
  next()
})

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'UP' })
})

// Routes
app.use('/api/sms', smsRoutes)

// Error handling middleware
app.use((err, req, res, next) => {
  logger.error(err.stack)
  res.status(500).json({
    status: 'error',
    message: err.message || 'Internal Server Error',
  })
})

module.exports = app
