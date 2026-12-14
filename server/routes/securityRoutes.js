const express = require('express')
const bcrypt = require('bcrypt')
const rateLimit = require('express-rate-limit')
const { Customer, CustomerSession } = require('../models')
const requireAuth = require('../middleware/requireAuth')
const { parseUserAgent, getClientIp } = require('../utils/sessionUtils')

const router = express.Router()

const pinChangeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many failed PIN change attempts. Please wait 15 minutes and try again.' }
})

router.get('/profile', requireAuth, async (req, res) => {
  try {
    const customer = req.customer
    const account = req.account
    if (!customer || !account) return res.status(404).json({ message: 'Customer profile not found.' })

    return res.json({
      profile: {
        customer_id: String(customer._id),
        full_name: customer.full_name,
        email: customer.email,
        phone: customer.phone,
        role: customer.role || 'CUSTOMER',
        aadhaar_card: customer.aadhaar_card,
        pan_card: customer.pan_card,
        kyc_verified: Boolean(customer.aadhaar_card && customer.pan_card),
        member_since: customer.created_at,
        account_id: String(account._id),
        account_number: String(account.account_number),
        account_type: account.account_type,
        balance: account.balance,
        status: account.status,
        card_status: account.card_status || 'ACTIVE',
        single_session_enforced: true
      }
    })
  } catch (error) {
    console.error('Security profile fetch error:', error.message)
    return res.status(500).json({ message: 'Unable to fetch security profile.' })
  }
})

router.put('/profile', requireAuth, async (req, res) => {
  const { full_name, email, phone } = req.body
  if (
    typeof full_name !== 'string' ||
    typeof email !== 'string' ||
    typeof phone !== 'string' ||
    !full_name.trim() ||
    !email.trim() ||
    !phone.trim()
  ) {
    return res.status(400).json({ message: 'Please provide valid full name, email address, and phone number.' })
  }

  const cleanName = full_name.trim()
  const cleanEmail = email.trim().toLowerCase()
  const cleanPhone = phone.trim()

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ message: 'Please enter a valid email address.' })
  }
  if (!/^\+?[0-9]{7,15}$/.test(cleanPhone.replace(/[\s-]/g, ''))) {
    return res.status(400).json({ message: 'Please enter a valid phone number (7-15 digits).' })
  }

  try {
    const duplicate = await Customer.findOne({
      email: cleanEmail,
      _id: { $ne: req.customer._id }
    })
    if (duplicate) {
      return res.status(409).json({ message: 'This email address is already registered to another account.' })
    }

    req.customer.full_name = cleanName
    req.customer.email = cleanEmail
    req.customer.phone = cleanPhone
    await req.customer.save()

    return res.json({
      message: 'Profile details updated successfully.',
      customer: {
        customer_id: String(req.customer._id),
        full_name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        aadhaar_card: req.customer.aadhaar_card,
        pan_card: req.customer.pan_card
      }
    })
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'This email address is already registered to another account.' })
    }
    console.error('Profile update error:', error.message)
    return res.status(500).json({ message: 'Unable to update details. Please try again.' })
  }
})

router.put('/change-pin', requireAuth, pinChangeLimiter, async (req, res) => {
  const { current_pin, new_pin, confirm_pin } = req.body
  if (
    typeof current_pin !== 'string' ||
    typeof new_pin !== 'string' ||
    typeof confirm_pin !== 'string' ||
    !/^\d{4}$/.test(current_pin) ||
    !/^\d{4}$/.test(new_pin) ||
    !/^\d{4}$/.test(confirm_pin)
  ) {
    return res.status(400).json({ message: 'PIN must be exactly 4 numeric digits.' })
  }

  if (new_pin !== confirm_pin) {
    return res.status(400).json({ message: 'New PIN and confirmation PIN do not match.' })
  }
  if (current_pin === new_pin) {
    return res.status(400).json({ message: 'New PIN must be different from your current PIN.' })
  }

  try {
    const isCurrentValid = await req.customer.comparePin(current_pin)
    if (!isCurrentValid) {
      return res.status(401).json({ message: 'Current PIN is incorrect.' })
    }

    req.customer.pin_hash = await bcrypt.hash(new_pin, 12)
    await req.customer.save()

    return res.json({ message: 'Security PIN updated successfully.' })
  } catch (error) {
    console.error('PIN update error:', error.message)
    return res.status(500).json({ message: 'Unable to update PIN. Please try again.' })
  }
})

router.get('/sessions', requireAuth, async (req, res) => {
  try {
    const currentSessionId = req.sessionID
    const sessions = await CustomerSession.find({ customer_id: req.customer._id })
      .sort({ is_active: -1, last_active: -1 })
      .limit(15)
      .lean()

    const formatted = sessions.map((s) => ({
      session_id: s.session_id,
      ip_address: s.ip_address || '127.0.0.1',
      device_name: s.device_name || 'Personal Computer',
      browser: s.browser || 'Web Browser',
      os: s.os || 'Desktop OS',
      is_current: s.session_id === currentSessionId,
      is_active: Boolean(s.is_active && s.session_id === currentSessionId),
      created_at: s.created_at,
      last_active: s.last_active,
      status:
        s.session_id === currentSessionId
          ? 'Active (Current Device)'
          : s.is_active
          ? 'Active'
          : s.revoked_reason === 'SUPERSEDED_BY_NEW_LOGIN'
          ? 'Terminated (Concurrent login detected)'
          : s.revoked_reason === 'USER_LOGOUT'
          ? 'Logged Out'
          : s.revoked_reason === 'TERMINATED_BY_USER'
          ? 'Terminated by user'
          : 'Expired'
    }))

    const parsed = parseUserAgent(req.headers['user-agent'])
    const current = formatted.find((s) => s.is_current) || {
      session_id: currentSessionId,
      ip_address: getClientIp(req),
      device_name: parsed.device,
      browser: parsed.browser,
      os: parsed.os,
      is_current: true,
      is_active: true,
      created_at: new Date(),
      last_active: new Date(),
      status: 'Active (Current Device)'
    }

    return res.json({
      single_session_policy: {
        enforced: true,
        rule: 'Only 1 active login session is permitted per customer account. Any new login automatically terminates prior sessions.',
        active_count: 1
      },
      current_session: current,
      sessions: formatted
    })
  } catch (error) {
    console.error('Fetch sessions error:', error.message)
    return res.status(500).json({ message: 'Unable to load active sessions.' })
  }
})


router.post('/sessions/terminate-others', requireAuth, async (req, res) => {
  try {
    const now = new Date()
    const currentSessionId = req.sessionID

    await CustomerSession.updateMany(
      { customer_id: req.customer._id, session_id: { $ne: currentSessionId }, is_active: true },
      { $set: { is_active: false, revoked_at: now, revoked_reason: 'TERMINATED_BY_USER' } }
    )

    req.customer.active_session_id = currentSessionId
    await req.customer.save()

    return res.json({ message: 'All other sessions have been terminated. Your current session remains secure.' })
  } catch (error) {
    console.error('Terminate other sessions error:', error.message)
    return res.status(500).json({ message: 'Unable to terminate other sessions.' })
  }
})

module.exports = router

