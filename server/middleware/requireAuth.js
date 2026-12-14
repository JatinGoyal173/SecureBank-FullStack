const { Customer, Account, CustomerSession } = require('../models')

/**
 * Authentication Middleware using Mongoose
 * Verifies session credentials, ensures active Customer and Account exist in MongoDB via Mongoose,
 * enforces single active session policy, and attaches Mongoose models to req.user / req.customer / req.account.
 */
async function requireAuth(req, res, next) {
  try {
    if (!req.session || !req.session.customerId || !req.session.accountId) {
      return res.status(401).json({ message: 'Please log in first.', code: 'UNAUTHENTICATED' })
    }

    // const customerId = req.session.customerId
    // const accountId = req.session.accountId
    // if (!customerId || !accountId) {
    //   return res.status(401).json({ message: 'Please log in again.', code: 'UNAUTHENTICATED' })
    // }

    // Authenticate using Mongoose Customer model
    const customer = await Customer.findById(customerId)
    if (!customer) {
      return res.status(401).json({ message: 'Account not found. Please log in again.', code: 'USER_NOT_FOUND' })
    }

    if (customer.status === 'BLOCKED') {
      return res.status(403).json({ message: 'Your account has been blocked. Please contact support.', code: 'USER_BLOCKED' })
    }

    // Fetch corresponding account using Mongoose Account model
    const account = await Account.findById(accountId)
    if (!account) {
      return res.status(401).json({ message: 'Bank account not found. Please log in again.', code: 'ACCOUNT_NOT_FOUND' })
    }

    // Single active session check
    if (customer.active_session_id && customer.active_session_id !== req.sessionID) {
      req.session.destroy(() => {})
      res.clearCookie('securebank.sid')
      return res.status(401).json({
        message: 'You have been logged out because this account was logged into from another device or browser. Simultaneous logins are blocked for your security.',
        code: 'SESSION_SUPERSEDED'
      })
    }

    // Update active timestamp on session via Mongoose CustomerSession model
    await CustomerSession.updateOne(
      { session_id: req.sessionID, is_active: true },
      { $set: { last_active: new Date() } }
    )

    // Attach authenticated Mongoose documents to request object
    req.customer = customer
    req.user = customer
    req.account = account

    return next()
  } catch (error) {
    console.error('requireAuth middleware error:', error.message)
    return res.status(500).json({ message: 'Authentication check failed.' })
  }
}

module.exports = requireAuth
