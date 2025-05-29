require('dotenv').config()
const app = require('./app')
const logger = require('./utils/logger')
const { connectDB } = require('./config/database')

const PORT = process.env.PORT || 3000

// Connect to database
connectDB()
  .then(() => {
    // Start the server
    app.listen(PORT, () => {
      logger.info(`SMS Service running on port ${PORT}`)
    })
  })
  .catch((error) => {
    logger.error('Failed to connect to database:', error)
    process.exit(1)
  })
