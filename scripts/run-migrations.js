#!/usr/bin/env node

const { Sequelize } = require('sequelize')
const path = require('path')
const { Umzug, SequelizeStorage } = require('umzug')
const mysql = require('mysql2/promise')

require('dotenv').config({ path: path.resolve(__dirname, '../.env') })

const dbConfig = {
  host: process.env.DB_HOST,
  username: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: process.env.DB_PORT || 3306,
  dialect: process.env.DB_DIALECT || 'mysql',
  logging: false,
}


const sequelize = new Sequelize(dbConfig)

async function checkDatabaseExists() {
  const connection = await mysql.createConnection({
    host: dbConfig.host,
    port: dbConfig.port,
    user: dbConfig.username,
    password: dbConfig.password,
  })

  try {
    const [rows] = await connection.query(`SHOW DATABASES LIKE '${dbConfig.database}'`)
    return rows.length > 0
  } finally {
    await connection.end()
  }
}

async function runMigrations() {
  console.log('Starting migrations...')
  
  const migrator = new Umzug({
    migrations: {
      glob: path.join(__dirname, '../src/migrations/*.js'),
      resolve: ({ name, path }) => {
        // Get the migration file
        const migration = require(path)
        return {
          name,
          up: async () => {
            console.log(`Running migration: ${name}`)
            await migration.up(sequelize.getQueryInterface(), Sequelize)
          },
          down: async () => {
            console.log(`Reverting migration: ${name}`)
            await migration.down(sequelize.getQueryInterface(), Sequelize)
          }
        }
      }
    },
    context: sequelize.getQueryInterface(),
    storage: new SequelizeStorage({ 
      sequelize,
      modelName: 'SequelizeMeta',
      tableName: 'SequelizeMeta'
    }),
    logger: console,
  })

  // Run pending migrations
  await migrator.up()
  console.log('All migrations completed successfully')
}

async function main() {
  try {
    const exists = await checkDatabaseExists()
    if (!exists) {
      console.error(
        `\nERROR: Database "${dbConfig.database}" does not exist.\n` +
        `Please create the database before running migrations:\n\n` +
        `  CREATE DATABASE \`${dbConfig.database}\`;\n`
      )
      process.exit(1)
    }

    await sequelize.authenticate()
    console.log('Database connection established.')

    // Drop existing SequelizeMeta table if it exists
    await sequelize.getQueryInterface().dropTable('SequelizeMeta', { ifExists: true })
    console.log('Dropped existing SequelizeMeta table')

    await runMigrations()
    console.log('Migrations completed successfully')
    process.exit(0)
  } catch (error) {
    console.error('Migration failed:', error)
    process.exit(1)
  }
}

main()