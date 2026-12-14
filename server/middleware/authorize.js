// Role-based and Resource-based Authorization Middlewares using Mongoose

/**
 * Authorize users based on their assigned role in the Mongoose Customer model.
 * E.g., authorizeRoles('ADMIN'), authorizeRoles('CUSTOMER', 'ADMIN')
 */
function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    const user = req.user || req.customer
    if (!user) {
      return res.status(401).json({
        message: 'Authentication required before checking permissions.',
        code: 'UNAUTHENTICATED'
      })
    }

//     const userRole = user.role || 'CUSTOMER'
//     if (!allowedRoles.includes(userRole)) {
//       return res.status(403).json({
//         message: `Access denied. Role '${userRole}' is not authorized to access this resource. Required role(s): ${allowedRoles.join(', ')}.`,
//         code: 'FORBIDDEN'
//       })
//     }

//     next()
//   }
// }

/**
 * Authorize that the active bank account belongs to the authenticated customer document.
 */
function authorizeAccountOwner(req, res, next) {
  const customer = req.customer || req.user
  const account = req.account

  if (!customer || !account) {
    return res.status(401).json({
      message: 'Authentication required.',
      code: 'UNAUTHENTICATED'
    })
  }

  if (String(account.customer_id) !== String(customer._id)) {
    return res.status(403).json({
      message: 'Access denied. You are not authorized to access or perform operations on this account.',
      code: 'UNAUTHORIZED_ACCOUNT_ACCESS'
    })
  }

  next()
}

/**
 * Authorize that the account status is ACTIVE before performing financial transactions.
 */
function authorizeActiveAccount(req, res, next) {
  const account = req.account
  if (!account) {
    return res.status(404).json({ message: 'Account not found.' })
  }

  if (account.status !== 'ACTIVE') {
    return res.status(403).json({
      message: `This account is ${account.status.toLowerCase()} and cannot perform transactions.`,
      code: 'ACCOUNT_INACTIVE'
    })
  }

  next()
}

/**
 * Authorize that the customer has verified KYC documents uploaded.
 */
function authorizeKyc(req, res, next) {
  const customer = req.customer || req.user
  if (!customer || !customer.aadhaar_card || !customer.pan_card) {
    return res.status(403).json({
      message: 'KYC documents (Aadhaar card and PAN card) are required to perform this action.',
      code: 'KYC_INCOMPLETE'
    })
  }

  next()
}

module.exports = {
  authorizeRoles,
  authorizeAccountOwner,
  authorizeActiveAccount,
  authorizeKyc
}
