const express = require('express')
const bcrypt = require('bcrypt')
const crypto = require('crypto')
const { Customer, Account } = require('../models')
const { handleKycUpload, deleteUploadedFiles } = require('../middleware/upload')
const requireAuth = require('../middleware/requireAuth')
const { authorizeRoles } = require('../middleware/authorize')

const router = express.Router()

// Generate a random 16-digit bank account number
function generateAccountNumber() {
  let value = String(crypto.randomInt(1, 10))
  for (let i = 1; i < 16; i++) {
    value += String(crypto.randomInt(0, 10))
  }
  return value
}

/**
 * @route   POST /api/customers/register
 * @desc    Create bank account with Multer upload for Aadhaar card & PAN card photos,
 *          and save with Mongoose Customer & Account models.
 * @access  Public
 */
router.post('/register', handleKycUpload, async (req, res) => {
  const { full_name, email, phone, pin } = req.body
  const files = req.files || {}

  const aadhaarFile = files.aadhaar_card ? files.aadhaar_card[0] : null
  const panFile = files.pan_card ? files.pan_card[0] : null

  // Verify that both KYC document photos were uploaded via Multer
  if (!aadhaarFile || !panFile) {
    deleteUploadedFiles(files)
    return res.status(400).json({
      message: 'Both Aadhaar card and PAN card photos are mandatory to create an account.'
    })
  }

  // Basic field validation
  if (
    typeof full_name !== 'string' ||
    typeof email !== 'string' ||
    typeof phone !== 'string' ||
    typeof pin !== 'string' ||
    !full_name.trim() ||
    !email.trim() ||
    !phone.trim() ||
    !/^\d{4}$/.test(pin)
  ) {
    deleteUploadedFiles(files)
    return res.status(400).json({
      message: 'Please provide valid personal details and a 4-digit PIN.'
    })
  }

  const cleanName = full_name.trim()
  const cleanEmail = email.trim().toLowerCase()
  const cleanPhone = phone.trim()

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    deleteUploadedFiles(files)
    return res.status(400).json({ message: 'Please enter a valid email address.' })
  }

  if (!/^\d{10}$/.test(cleanPhone)) {
    deleteUploadedFiles(files)
    return res.status(400).json({ message: 'Please enter a valid 10-digit phone number.' })
  }

  let savedCustomer = null

  try {
    // Check if customer email already exists in Mongoose
    const existing = await Customer.findOne({ email: cleanEmail })
    if (existing) {
      deleteUploadedFiles(files)
      return res.status(409).json({ message: 'An account with this email address already exists.' })
    }

    // Hash the 4-digit PIN
    const pin_hash = await bcrypt.hash(pin, 12)

    // Construct file paths for static access
    const aadhaarPath = `/uploads/documents/${aadhaarFile.filename}`
    const panPath = `/uploads/documents/${panFile.filename}`

    // Create Customer document using Mongoose
    const customer = new Customer({
      full_name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      pin_hash,
      role: 'CUSTOMER',
      status: 'ACTIVE',
      aadhaar_card: aadhaarPath,
      pan_card: panPath,
      aadhaar_original_name: aadhaarFile.originalname,
      pan_original_name: panFile.originalname
    })

    savedCustomer = await customer.save()

    // Generate unique 16-digit account number and save Mongoose Account
    let accountNumber
    let savedAccount
    for (let attempt = 0; attempt < 10; attempt++) {
      accountNumber = generateAccountNumber()
      try {
        const account = new Account({
          customer_id: savedCustomer._id,
          account_number: accountNumber,
          account_type: 'SAVINGS',
          balance: 0,
          status: 'ACTIVE',
          card_status: 'ACTIVE',
          card_daily_limit: null
        })
        savedAccount = await account.save()
        break
      } catch (err) {
        if (err.code === 11000) continue
        throw err
      }
    }

    if (!savedAccount) {
      await Customer.findByIdAndDelete(savedCustomer._id)
      savedCustomer = null
      deleteUploadedFiles(files)
      return res.status(500).json({ message: 'Unable to generate unique account number. Please try again.' })
    }

    return res.status(201).json({
      message: 'Registration and bank account creation successful!',
      customer_id: String(savedCustomer._id),
      account_id: String(savedAccount._id),
      account_number: accountNumber,
      account_type: savedAccount.account_type,
      balance: '0.00',
      documents: {
        aadhaar_card: aadhaarPath,
        pan_card: panPath
      }
    })
  } catch (error) {
    if (savedCustomer && savedCustomer._id) {
      await Customer.findByIdAndDelete(savedCustomer._id).catch(() => {})
    }
    deleteUploadedFiles(files)
    if (error.code === 11000) {
      return res.status(409).json({ message: 'This email address is already registered.' })
    }
    console.error('Registration error:', error.message)
    return res.status(500).json({ message: 'Registration failed. Please try again.' })
  }
})

/**
 * @route   GET /api/customers/kyc
 * @desc    Get customer's uploaded Aadhaar card & PAN card photo details
 * @access  Private (Authenticated customer)
 */
router.get('/kyc', requireAuth, async (req, res) => {
  try {
    const customer = req.customer
    return res.json({
      kyc_status: 'VERIFIED',
      aadhaar_card: customer.aadhaar_card,
      pan_card: customer.pan_card,
      aadhaar_original_name: customer.aadhaar_original_name,
      pan_original_name: customer.pan_original_name,
      uploaded_at: customer.created_at
    })
  } catch (error) {
    console.error('KYC fetch error:', error.message)
    return res.status(500).json({ message: 'Unable to retrieve KYC document details.' })
  }
})
 catch (error) {
    console.error('KYC fetch error:', error.message)
    return res.status(500).json({ message: 'Unable to retrieve KYC document details.' })
  }
})

/**
 * @route   GET /api/customers/admin/all
 * @desc    Authorized admin-only route to inspect all customers and their KYC verification
 * @access  Private (Role: ADMIN only)
 */
router.get('/admin/all', requireAuth, authorizeRoles('ADMIN'), async (_req, res) => {
  try {
    const customers = await Customer.find().select('-pin_hash').lean()
    return res.json({ customers })
  } catch (error) {
    console.error('Admin fetch error:', error.message)
    return res.status(500).json({ message: 'Unable to fetch customer list.' })
  }
})

module.exports = router
