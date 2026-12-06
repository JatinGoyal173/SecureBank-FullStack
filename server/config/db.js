const mongoose = require('mongoose')
require('dotenv').config()

const uri = process.env.MONGODB_URI
if (!uri) {
  throw new Error('MONGODB_URI is missing. Add it to server/.env.')
}

let connectionPromise = null
let resolveClientReady
const clientReadyPromise = new Promise((resolve) => {
  resolveClientReady = resolve
})

async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    const db = mongoose.connection.db
    resolveClientReady(mongoose.connection.getClient())
    return db
  }

  if (!connectionPromise) {
    const dbName = process.env.MONGODB_DB || 'secure_db'
    connectionPromise = mongoose
      .connect(uri, {
        dbName,
        autoIndex: true
      })
      .then(async () => {
        console.log(`Connected to MongoDB Atlas (${dbName}) via Mongoose`)
        const db = mongoose.connection.db
        // Ensure necessary indexes exist
        await Promise.allSettled([
          db.collection('customers').createIndex({ email: 1 }, { unique: true }),
          db.collection('accounts').createIndex({ account_number: 1 }, { unique: true }),
          db.collection('accounts').createIndex({ customer_id: 1 }, { unique: true }),
          db.collection('transactions').createIndex({ account_id: 1, created_at: -1 }),
          db.collection('customer_sessions').createIndex({ customer_id: 1, last_active: -1 })
        ])
        resolveClientReady(mongoose.connection.getClient())
        return db
      })
      .catch((error) => {
        connectionPromise = null
        throw error
      })
  }

  await connectionPromise
  return mongoose.connection.db
}

async function getDb() {
  return connectDB()
}

function getClient() {
  return mongoose.connection.getClient()
}

function getClientPromise() {
  return clientReadyPromise
}

module.exports = { mongoose, connectDB, getDb, getClient, getClientPromise }
