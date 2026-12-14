// const express = require('express')
// const rateLimit = require('express-rate-limit')
// const { Customer, Account, CustomerSession } = require('../models')
// const requireAuth = require('../middleware/requireAuth')
// const { parseUserAgent, getClientIp } = require('../utils/sessionUtils')

const router = express.Router()

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 3,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many failed login attempts. Please wait 15 minutes and try again.' }
})

/**
 * @route   POST /api/auth/login
 * @desc    Authenticate customer using Mongoose models, verify 4-digit PIN,
 *          and create single active session.
 * @access  Public
 */
router.post('/login', loginLimiter, async (req, res) => {
  try {
    const { account_number, pin } = req.body

    if (
      typeof account_number !== 'string' ||
      typeof pin !== 'string' ||
      !/^\d{16}$/.test(account_number) ||
      !/^\d{4}$/.test(pin)
    ) {
      return res.status(400).json({ message: 'Enter a valid 16-digit account number and 4-digit PIN.' })
    }

    // Lookup Account using Mongoose model
    const account = await Account.findOne({ account_number })
    if (!account) {
      return res.status(401).json({ message: 'Invalid account number or PIN.' })
    }

    if (account.status !== 'ACTIVE') {
      return res.status(403).json({ message: 'This account is not active.' })
    }

    // Lookup Customer using Mongoose model
    const customer = await Customer.findById(account.customer_id)
    if (!customer) {
      return res.status(401).json({ message: 'Invalid account number or PIN.' })
    }

    if (customer.status === 'BLOCKED') {
      return res.status(403).json({ message: 'Your account has been suspended. Please contact customer care.' })
    }

    // Verify PIN with Mongoose model instance method
    const isPinValid = await customer.comparePin(pin)
    if (!isPinValid) {
      return res.status(401).json({ message: 'Invalid account number or PIN.' })
    }

    // Regenerate express session
    req.session.regenerate((error) => {
      if (error) {
        console.error('Session creation error:', error.message)
        return res.status(500).json({ message: 'Unable to create a login session.' })
      }

      req.session.customerId = String(customer._id)
      req.session.accountId = String(account._id)

      req.session.save(async (saveError) => {
        if (saveError) {
          return res.status(500).json({ message: 'Unable to save the login session.' })
        }

        try {
          const now = new Date()
          const newSessionId = req.sessionID
          const userAgentString = req.headers['user-agent'] || ''
          const { browser, os, device } = parseUserAgent(userAgentString)
          const clientIp = getClientIp(req)

          // Invalidate existing sessions for this customer to enforce single active session policy
          await CustomerSession.updateMany(
            { customer_id: customer._id, is_active: true },
            {
              $set: {
                is_active: false,
                revoked_at: now,
                revoked_reason: 'SUPERSEDED_BY_NEW_LOGIN'
              }
            }
          )

          // Record new active session using Mongoose CustomerSession model
          await CustomerSession.create({
            session_id: newSessionId,
            customer_id: customer._id,
            ip_address: clientIp,
            user_agent: userAgentString.slice(0, 500),
            device_name: device,
            browser,
            os,
            is_active: true,
            created_at: now,
            last_active: now,
            revoked_at: null,
            revoked_reason: null
          })

          // Update active session pointer in Mongoose Customer document
          customer.active_session_id = newSessionId
          await customer.save()

          return res.json({
            message: 'Login successful.',
            customer: {
              customer_id: String(customer._id),
              full_name: customer.full_name,
              email: customer.email,
              phone: customer.phone,
              role: customer.role || 'CUSTOMER',
              aadhaar_card: customer.aadhaar_card,
              pan_card: customer.pan_card,
              kyc_verified: Boolean(customer.aadhaar_card && customer.pan_card)
            },
            account: {
              account_id: String(account._id),
              account_number: String(account.account_number),
              account_type: account.account_type,
              balance: Number(account.balance)
            },
            session: {
              session_id: newSessionId,
              device,
              browser,
              os,
              ip_address: clientIp
            }
          })
        } catch (dbError) {
          console.error('Session persistence error:', dbError.message)
          return res.status(500).json({ message: 'Unable to securely record login session. Please try again.' })
        }
      })
    })
  } catch (error) {
    console.error('Login error:', error.message)
    return res.status(500).json({ message: 'Login failed. Please try again.' })
  }
})

/**
 * @route   POST /api/auth/logout
 * @desc    Invalidate current session using Mongoose CustomerSession model
 * @access  Public / Private
 */
router.post('/logout', async (req, res) => {
  const sessionId = req.sessionID
  const customerId = req.session?.customerId

  try {
    if (customerId) {
      const now = new Date()
      await CustomerSession.updateOne(
        { session_id: sessionId, is_active: true },
        {
          $set: {
            is_active: false,
            revoked_at: now,
            revoked_reason: 'USER_LOGOUT',
            last_active: now
          }
        }
      )

      await Customer.updateOne(
        { _id: customerId, active_session_id: sessionId },
        { $set: { active_session_id: null } }
      )
    }
  } catch (error) {
    console.error('Logout DB cleanup error:', error.message)
  }

  if (!req.session) return res.json({ message: 'Logged out successfully.' })

  req.session.destroy((error) => {
    if (error) return res.status(500).json({ message: 'Logout failed.' })
    res.clearCookie('securebank.sid')
    return res.json({ message: 'Logged out successfully.' })
  })
})

/**
 * @route   GET /api/auth/session-check
 * @desc    Validate that authenticated session is active
 * @access  Private
 */
router.get('/session-check', requireAuth, (req, res) =>
  res.json({
    active: true,
    customerId: req.session.customerId,
    accountId: req.session.accountId,
    role: req.user?.role || 'CUSTOMER'
  })
)

/**
 * @route   GET /api/auth/me
 * @desc    Get current authenticated customer & account profile via Mongoose
 * @access  Private
 */
router.get('/me', requireAuth, (req, res) => {
  res.json({
    customer: {
      customer_id: String(req.customer._id),
      full_name: req.customer.full_name,
      email: req.customer.email,
      phone: req.customer.phone,
      role: req.customer.role || 'CUSTOMER',
      status: req.customer.status,
      aadhaar_card: req.customer.aadhaar_card,
      pan_card: req.customer.pan_card,
      kyc_verified: Boolean(req.customer.aadhaar_card && req.customer.pan_card),
      created_at: req.customer.created_at
    },
    account: {
      account_id: String(req.account._id),
      account_number: req.account.account_number,
      account_type: req.account.account_type,
      balance: req.account.balance,
      card_status: req.account.card_status
    }
  })
})

module.exports = router
