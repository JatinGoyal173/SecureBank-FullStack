// const express = require('express')
// const cors = require('cors')
// const session = require('express-session')
// const { MongoStore } = require('connect-mongo')
// const helmet = require('helmet')
// const crypto = require('crypto')
// const fs = require('fs')
// const path = require('path')
// require('dotenv').config()

const { connectDB, getClientPromise, mongoose } = require('./config/db')
const requireAuth = require('./middleware/requireAuth')
const { uploadDir } = require('./middleware/upload')
const customerRoutes = require('./routes/customerRoutes')
const authRoutes = require('./routes/authRoutes')
const transactionRoutes = require('./routes/transactionRoutes')
const cardRoutes = require('./routes/cardRoutes')
const securityRoutes = require('./routes/securityRoutes')

const app = express()
const isProduction = process.env.NODE_ENV === 'production'

// Validate session secret strength
const configuredSecret = process.env.SESSION_SECRET
if (isProduction && (!configuredSecret || configuredSecret.length < 32)) {
  throw new Error('SESSION_SECRET must be set to at least 32 characters in production.')
}
if (!isProduction && (!configuredSecret || configuredSecret.length < 32)) {
  console.warn('Security warning: SESSION_SECRET in server/.env should be at least 32 characters long.')
}

// Trust first proxy hop (needed for secure cookies and client IP behind reverse proxies)
app.set('trust proxy', 1)

// Security HTTP headers
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
  })
)

// Cross-origin resource sharing
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173', credentials: true }))

// Body parsing
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

// Session middleware backed by MongoDB store
app.use(
  session({
    name: 'securebank.sid',
    secret: configuredSecret || crypto.randomBytes(32).toString('hex'),
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({
      clientPromise: getClientPromise(),
      dbName: process.env.MONGODB_DB || 'secure_db',
      collectionName: 'express_sessions',
      ttl: 30 * 60,
      touchAfter: 60
    }),
    cookie: {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'lax',
      maxAge: 30 * 60 * 1000
    }
  })
)

// Authenticated KYC document access (replaces public static /uploads exposure)
app.get('/uploads/documents/:filename', requireAuth, (req, res) => {
  const rawName = String(req.params.filename || '')
  const safeName = path.basename(rawName)

  if (!safeName || safeName !== rawName || !/^[a-zA-Z0-9._-]+$/.test(safeName)) {
    return res.status(400).json({ message: 'Invalid document filename.' })
  }

  const expectedDbPath = `/uploads/documents/${safeName}`
  const isAdmin = req.customer.role === 'ADMIN'
  const isOwner =
    req.customer.aadhaar_card === expectedDbPath ||
    req.customer.pan_card === expectedDbPath

  if (!isAdmin && !isOwner) {
    return res.status(403).json({
      message: 'Access denied. You are not authorized to view this KYC document.',
      code: 'FORBIDDEN'
    })
  }

  const resolvedDir = path.resolve(uploadDir)
  const resolvedFile = path.resolve(resolvedDir, safeName)
  if (!resolvedFile.startsWith(resolvedDir + path.sep) || !fs.existsSync(resolvedFile)) {
    return res.status(404).json({ message: 'Document not found.' })
  }

  res.setHeader('X-Content-Type-Options', 'nosniff')
  return res.sendFile(resolvedFile)
})

// API routes
app.use('/api/auth', authRoutes)
app.use('/api/customers', customerRoutes)
app.use('/api/transactions', transactionRoutes)
app.use('/api/card', cardRoutes)
app.use('/api/security', securityRoutes)

app.get('/', (_req, res) => res.json({ message: 'SecureBank backend is running!' }))

app.get('/api/test-db', async (_req, res) => {
  try {
    const db = await connectDB()
    await db.command({ ping: 1 })
    res.json({
      message: 'MongoDB Atlas & Mongoose connection successful!',
      database: db.databaseName,
      mongooseState: mongoose.connection.readyState === 1 ? 'Connected' : 'Connecting'
    })
  } catch (error) {
    console.error('Database connection failed:', error.message)
    res.status(500).json({ message: 'Database connection failed.' })
  }
})

async function startServer() {
  try {
    await connectDB()
    const port = process.env.PORT || 5000
    app.listen(port, () => console.log(`Server running on port ${port}`))
  } catch (error) {
    console.error('Failed to start server:', error.message)
    process.exit(1)
  }
}

if (require.main === module) startServer()
module.exports = app
