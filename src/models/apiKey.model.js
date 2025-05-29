const { DataTypes } = require('sequelize')
const sequelize = require('../config/database')
const crypto = require('crypto')

/**
 * API Key Model
 * Stores API keys for service authentication
 */
const ApiKey = sequelize.define(
  'ApiKey',
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    key: {
      type: DataTypes.STRING(64),
      allowNull: false,
      unique: true,
    },
    serviceId: {
      type: DataTypes.STRING,
      allowNull: false,
      comment: 'Internal service identifier',
    },
    serviceName: {
      type: DataTypes.STRING,
      allowNull: false,
      comment: 'Human-readable service name',
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
    lastUsedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    expiresAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    updatedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: 'api_keys',
    timestamps: true,
    indexes: [
      {
        unique: true,
        fields: ['key'],
      },
      {
        fields: ['serviceId'],
      },
      {
        fields: ['isActive'],
      },
    ],
  }
)

/**
 * Generate a new API key
 * @param {Object} options
 * @param {string} options.serviceId - Internal service ID
 * @param {string} options.serviceName - Human-readable service name
 * @param {string} [options.description] - Optional description
 * @param {Date} [options.expiresAt] - Optional expiration date
 * @returns {Promise<ApiKey>}
 */
ApiKey.generate = async ({ serviceId, serviceName, description = null, expiresAt = null }) => {
  // Generate a secure random API key
  const key = `sk_${crypto.randomBytes(32).toString('hex')}`

  return ApiKey.create({
    key,
    serviceId,
    serviceName,
    description,
    expiresAt,
    isActive: true,
  })
}

/**
 * Validate an API key
 * @param {string} key - API key to validate
 * @returns {Promise<boolean>}
 */
ApiKey.validate = async (key) => {
  if (!key) return false

  const record = await ApiKey.findOne({
    where: {
      key,
      isActive: true,
      [sequelize.Op.or]: [{ expiresAt: null }, { expiresAt: { [sequelize.Op.gt]: new Date() } }],
    },
  })

  if (record) {
    await record.update({ lastUsedAt: new Date() })
    return true
  }

  return false
}

module.exports = ApiKey
