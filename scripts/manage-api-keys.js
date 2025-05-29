#!/usr/bin/env node

const { program } = require('commander')
const { v4: uuidv4 } = require('uuid')
const { ApiKey } = require('../src/models')
const { sequelize } = require('../src/config/database')
const logger = require('../src/utils/logger')

// Initialize database connection
const initDb = async () => {
  try {
    await sequelize.authenticate()
    logger.info('Database connection has been established successfully.')
  } catch (error) {
    logger.error('Unable to connect to the database:', error)
    process.exit(1)
  }
}

// Generate a new API key
const generateApiKey = async (serviceId, serviceName, description, expiresInDays) => {
  try {
    let expiresAt = null
    if (expiresInDays) {
      expiresAt = new Date()
      expiresAt.setDate(expiresAt.getDate() + parseInt(expiresInDays))
    }

    const apiKey = await ApiKey.generate({
      serviceId,
      serviceName,
      description,
      expiresAt,
    })

    console.log('\n✅ API Key generated successfully!')
    console.log('\n=== API Key Details ===')
    console.log(`Service ID:   ${apiKey.serviceId}`)
    console.log(`Service Name: ${apiKey.serviceName}`)
    console.log(`API Key:      ${apiKey.key}`)
    console.log(`Expires At:   ${apiKey.expiresAt || 'Never'}`)
    console.log(`Created At:   ${apiKey.createdAt}`)

    if (description) {
      console.log(`Description:  ${apiKey.description}`)
    }

    console.log('\n⚠️  IMPORTANT: Save this key securely. It will not be shown again.')
    return apiKey
  } catch (error) {
    logger.error('Failed to generate API key:', error)
    throw error
  }
}

// List all API keys
const listApiKeys = async (showInactive = false) => {
  try {
    const where = {}
    if (!showInactive) {
      where.isActive = true
    }

    const apiKeys = await ApiKey.findAll({
      where,
      order: [['createdAt', 'DESC']],
      attributes: [
        'id',
        'serviceId',
        'serviceName',
        'isActive',
        'lastUsedAt',
        'expiresAt',
        'createdAt',
        'description',
      ],
    })

    if (apiKeys.length === 0) {
      console.log('No API keys found.')
      return []
    }

    console.log('\n=== API Keys ===')
    console.table(
      apiKeys.map((key) => ({
        'Service ID': key.serviceId,
        'Service Name': key.serviceName,
        Active: key.isActive ? '✅' : '❌',
        'Last Used': key.lastUsedAt ? new Date(key.lastUsedAt).toLocaleString() : 'Never',
        Expires: key.expiresAt ? new Date(key.expiresAt).toLocaleDateString() : 'Never',
        Created: new Date(key.createdAt).toLocaleDateString(),
        Description: key.description || '',
      }))
    )

    return apiKeys
  } catch (error) {
    logger.error('Failed to list API keys:', error)
    throw error
  }
}

// Revoke an API key
const revokeApiKey = async (serviceId, hardDelete = false) => {
  try {
    if (hardDelete) {
      const count = await ApiKey.destroy({ where: { serviceId } })
      if (count > 0) {
        console.log(`\n✅ API key for service ${serviceId} has been permanently deleted.`)
      } else {
        console.log(`\n⚠️  No active API key found for service ${serviceId}.`)
      }
    } else {
      const [updated] = await ApiKey.update(
        { isActive: false },
        { where: { serviceId, isActive: true } }
      )

      if (updated > 0) {
        console.log(`\n✅ API key for service ${serviceId} has been revoked.`)
      } else {
        console.log(`\n⚠️  No active API key found for service ${serviceId}.`)
      }
    }
  } catch (error) {
    logger.error('Failed to revoke API key:', error)
    throw error
  }
}

// Main CLI program
const main = async () => {
  await initDb()

  program.name('sms-service').description('SMS Service CLI Tool').version('1.0.0')

  // Generate a new API key
  program
    .command('generate')
    .description('Generate a new API key')
    .requiredOption('-i, --service-id <id>', 'Service identifier (e.g., user-service)')
    .requiredOption('-n, --service-name <name>', 'Human-readable service name')
    .option('-d, --description <text>', 'Optional description')
    .option('-e, --expires-in-days <days>', 'Number of days until the key expires')
    .action(async (options) => {
      try {
        await generateApiKey(
          options.serviceId,
          options.serviceName,
          options.description,
          options.expiresInDays
        )
      } catch (error) {
        logger.error(error.message)
        process.exit(1)
      }
    })

  // List API keys
  program
    .command('list')
    .description('List all API keys')
    .option('-a, --all', 'Show all keys, including inactive ones')
    .action(async (options) => {
      try {
        await listApiKeys(options.all)
      } catch (error) {
        logger.error(error.message)
        process.exit(1)
      }
    })

  // Revoke an API key
  program
    .command('revoke')
    .description('Revoke an API key')
    .argument('<service-id>', 'Service ID of the API key to revoke')
    .option('--hard-delete', 'Permanently delete the API key instead of deactivating it')
    .action(async (serviceId, options) => {
      try {
        await revokeApiKey(serviceId, options.hardDelete)
      } catch (error) {
        logger.error(error.message)
        process.exit(1)
      }
    })

  // Show help if no arguments
  if (process.argv.length <= 2) {
    program.help()
  }

  program.parse(process.argv)
}

// Run the CLI
main().catch((error) => {
  logger.error('Unhandled error:', error)
  process.exit(1)
})
