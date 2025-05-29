const { Sequelize } = require('sequelize');
const logger = require('../utils/logger');

// Create a Sequelize instance
const sequelize = new Sequelize(
  process.env.DB_NAME || 'sms_service',
  process.env.DB_USER || 'root',
  process.env.DB_PASSWORD || '',
  {
    host: process.env.DB_HOST || 'localhost',
    dialect: 'mysql',
    logging: (msg) => logger && logger.info ? logger.info(msg) : console.log(msg),
  }
);

// Function to test database connection
const connectDB = async () => {
  try {
    await sequelize.authenticate();
    logger.info('Sequelize DB connection established successfully');
    return true;
  } catch (error) {
    logger.error('Sequelize DB connection error:', error.message);
    throw error;
  }
};

module.exports = {
  sequelize,
  connectDB,
};
