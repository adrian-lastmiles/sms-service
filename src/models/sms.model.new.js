const { DataTypes, Model, Op } = require('sequelize')
const sequelize = require('../config/database')

class SMS extends Model {
  /**
   * Create a new SMS record
   * @param {Object} data - SMS data
   * @param {string} data.serviceId - Service ID that sent the message
   * @param {string} data.provider - SMS provider name
   * @param {string} data.from - Sender number/ID
   * @param {string} data.to - Recipient phone number
   * @param {string} data.message - Message content
   * @param {Object} [options] - Additional options
   * @param {boolean} [options.isOtp] - Whether this is an OTP message
   * @param {number} [options.otpLength] - Length of OTP if applicable
   * @param {string} [options.encoding] - Message encoding (GSM/Unicode)
   * @param {Date} [options.scheduledAt] - When to send the message
   * @returns {Promise<SMS>}
   */
  static async createSMS(data, options = {}) {
    const {
      serviceId,
      provider,
      from,
      to,
      message,
      isOtp = false,
      otpLength = isOtp ? 6 : null,
      encoding = 'GSM',
      scheduledAt = null,
    } = { ...data, ...options }

    return this.create({
      serviceId,
      provider,
      from,
      to,
      message,
      isOtp,
      otpLength,
      encoding,
      scheduledAt,
      status: 'pending',
    })
  }

  /**
   * Update SMS status
   * @param {number} id - SMS ID
   * @param {string} status - New status
   * @param {Object} [updates] - Additional fields to update
   * @returns {Promise<[number, SMS[]]>}
   */
  static async updateStatus(id, status, updates = {}) {
    const updateData = { status }
    const now = new Date()

    // Set appropriate timestamps based on status
    if (status === 'sent') {
      updateData.sentAt = now
    } else if (status === 'delivered') {
      updateData.deliveredAt = now
    } else if (status === 'failed') {
      updateData.failedAt = now
    }

    return this.update({ ...updateData, ...updates }, { where: { id } })
  }

  /**
   * Find SMS by provider message ID
   * @param {string} provider - Provider name
   * @param {string} messageId - Provider's message ID
   * @returns {Promise<SMS|null>}
   */
  static async findByProviderMessageId(provider, messageId) {
    return this.findOne({
      where: {
        provider,
        messageId,
      },
    })
  }

  /**
   * Get paginated list of SMS messages
   * @param {Object} options - Query options
   * @param {number} [options.page=1] - Page number
   * @param {number} [options.limit=20] - Items per page
   * @param {string} [options.serviceId] - Filter by service ID
   * @param {string} [options.status] - Filter by status
   * @param {string} [options.to] - Filter by recipient
   * @param {Date} [options.startDate] - Filter by start date
   * @param {Date} [options.endDate] - Filter by end date
   * @returns {Promise<{data: SMS[], pagination: Object}>}
   */
  static async getPaginated({
    page = 1,
    limit = 20,
    serviceId,
    status,
    to,
    startDate,
    endDate,
  } = {}) {
    const offset = (page - 1) * limit
    const where = {}

    if (serviceId) where.serviceId = serviceId
    if (status) where.status = status
    if (to) where.to = to
    if (startDate || endDate) {
      where.createdAt = {}
      if (startDate) where.createdAt[Op.gte] = startDate
      if (endDate) where.createdAt[Op.lte] = endDate
    }

    const { count, rows } = await this.findAndCountAll({
      where,
      limit,
      offset,
      order: [['createdAt', 'DESC']],
      attributes: [
        'id',
        'messageId',
        'serviceId',
        'provider',
        'from',
        'to',
        'status',
        'isOtp',
        'cost',
        'segments',
        'encoding',
        'createdAt',
        'sentAt',
        'deliveredAt',
      ],
    })

    return {
      data: rows,
      pagination: {
        total: count,
        page,
        limit,
        totalPages: Math.ceil(count / limit),
      },
    }
  }
}

SMS.init(
  {
    id: {
      type: DataTypes.BIGINT,
      autoIncrement: true,
      primaryKey: true,
    },
    messageId: {
      type: DataTypes.STRING,
      field: 'message_id',
      comment: 'Provider message ID',
    },
    serviceId: {
      type: DataTypes.STRING,
      field: 'service_id',
      allowNull: false,
      comment: 'Service that sent the message',
    },
    provider: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    from: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    to: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        is: /^\+?[1-9]\d{1,14}$/, // E.164 format
      },
    },
    message: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    status: {
      type: DataTypes.ENUM('pending', 'sent', 'delivered', 'failed'),
      defaultValue: 'pending',
    },
    isOtp: {
      type: DataTypes.BOOLEAN,
      field: 'is_otp',
      defaultValue: false,
    },
    otpLength: {
      type: DataTypes.INTEGER,
      field: 'otp_length',
      allowNull: true,
    },
    cost: {
      type: DataTypes.DECIMAL(10, 4),
      allowNull: true,
    },
    segments: {
      type: DataTypes.INTEGER,
      defaultValue: 1,
    },
    encoding: {
      type: DataTypes.ENUM('GSM', 'Unicode'),
      defaultValue: 'GSM',
    },
    error: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    providerResponse: {
      type: DataTypes.JSON,
      field: 'provider_response',
      allowNull: true,
    },
    scheduledAt: {
      type: DataTypes.DATE,
      field: 'scheduled_at',
      allowNull: true,
    },
    sentAt: {
      type: DataTypes.DATE,
      field: 'sent_at',
      allowNull: true,
    },
    deliveredAt: {
      type: DataTypes.DATE,
      field: 'delivered_at',
      allowNull: true,
    },
    failedAt: {
      type: DataTypes.DATE,
      field: 'failed_at',
      allowNull: true,
    },
    createdAt: {
      type: DataTypes.DATE,
      field: 'created_at',
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    updatedAt: {
      type: DataTypes.DATE,
      field: 'updated_at',
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    modelName: 'SMS',
    tableName: 'sms_messages',
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ['message_id'] },
      { fields: ['service_id'] },
      { fields: ['to'] },
      { fields: ['status'] },
      { fields: ['created_at'] },
      { fields: ['is_otp'] },
    ],
  }
)

module.exports = SMS
