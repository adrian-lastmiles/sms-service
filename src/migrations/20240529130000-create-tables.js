'use strict'

module.exports = {
  up: async (queryInterface, Sequelize) => {
    // Create api_keys table
    await queryInterface.createTable('api_keys', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
      },
      key: {
        type: Sequelize.STRING(64),
        allowNull: false,
        unique: true,
      },
      serviceId: {
        type: Sequelize.STRING,
        allowNull: false,
        field: 'service_id',
      },
      serviceName: {
        type: Sequelize.STRING,
        allowNull: false,
        field: 'service_name',
      },
      description: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      isActive: {
        type: Sequelize.BOOLEAN,
        defaultValue: true,
        field: 'is_active',
      },
      lastUsedAt: {
        type: Sequelize.DATE,
        field: 'last_used_at',
        allowNull: true,
      },
      expiresAt: {
        type: Sequelize.DATE,
        field: 'expires_at',
        allowNull: true,
      },
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE,
        field: 'created_at',
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE,
        field: 'updated_at',
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'),
      },
      deletedAt: {
        type: Sequelize.DATE,
        field: 'deleted_at',
        allowNull: true,
      },
    })

    // Create sms_messages table
    await queryInterface.createTable('sms_messages', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.BIGINT,
      },
      messageId: {
        type: Sequelize.STRING,
        field: 'message_id',
        comment: 'Provider message ID',
      },
      serviceId: {
        type: Sequelize.STRING,
        field: 'service_id',
        comment: 'Service that sent the message',
      },
      provider: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      from: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      to: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      message: {
        type: Sequelize.TEXT,
        allowNull: false,
      },
      status: {
        type: Sequelize.ENUM('pending', 'sent', 'delivered', 'failed'),
        defaultValue: 'pending',
      },
      isOtp: {
        type: Sequelize.BOOLEAN,
        defaultValue: false,
        field: 'is_otp',
      },
      otpLength: {
        type: Sequelize.INTEGER,
        field: 'otp_length',
        allowNull: true,
      },
      cost: {
        type: Sequelize.DECIMAL(10, 4),
        allowNull: true,
      },
      segments: {
        type: Sequelize.INTEGER,
        defaultValue: 1,
      },
      encoding: {
        type: Sequelize.ENUM('GSM', 'Unicode'),
        defaultValue: 'GSM',
      },
      error: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      providerResponse: {
        type: Sequelize.JSON,
        field: 'provider_response',
        allowNull: true,
      },
      scheduledAt: {
        type: Sequelize.DATE,
        field: 'scheduled_at',
        allowNull: true,
      },
      sentAt: {
        type: Sequelize.DATE,
        field: 'sent_at',
        allowNull: true,
      },
      deliveredAt: {
        type: Sequelize.DATE,
        field: 'delivered_at',
        allowNull: true,
      },
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE,
        field: 'created_at',
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE,
        field: 'updated_at',
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'),
      },
    })

    // Create indexes
    await queryInterface.addIndex('sms_messages', ['message_id'])
    await queryInterface.addIndex('sms_messages', ['service_id'])
    await queryInterface.addIndex('sms_messages', ['to'])
    await queryInterface.addIndex('sms_messages', ['status'])
    await queryInterface.addIndex('sms_messages', ['created_at'])
    await queryInterface.addIndex('sms_messages', ['is_otp'])
  },

  down: async (queryInterface) => {
    await queryInterface.dropTable('api_keys')
    await queryInterface.dropTable('sms_messages')
  },
}
