const express = require('express')
const { getDb } = require('../config/db')
const requireAuth = require('../middleware/requireAuth')
const { authorizeActiveAccount } = require('../middleware/authorize')
const { getSpentToday } = require('../utils/cardUtils')
const { asObjectId, money } = require('../utils/mongoUtils')

// const router = express.Router()
// const MAX_DAILY_LIMIT = 10000000
// function isValidLimit(value) {
//   if (value === '' || value === null || value === undefined || typeof value === 'boolean') return false
//   const num = Number(value)
//   return Number.isFinite(num) && num > 0 && num <= MAX_DAILY_LIMIT && /^\d+(\.\d{1,2})?$/.test(String(value))
// }
// async function buildCardState(db, accountId) {
//   const account = await db.collection('accounts').findOne({ _id: asObjectId(accountId) })
//   if (!account) return null
//   const limit = account.card_daily_limit == null ? null : Number(account.card_daily_limit)
//   const spentToday = await getSpentToday(db, account._id)
//   return { card_status: account.card_status || 'ACTIVE', daily_limit: limit, spent_today: money(spentToday), remaining_today: limit === null ? null : money(Math.max(0, limit - spentToday)) }
// }

router.get('/', requireAuth, async (req, res) => {
  try {
    const db = await getDb(), card = await buildCardState(db, req.session.accountId)
    if (!card) return res.status(404).json({ message: 'Account not found.' })
    return res.json({ card })
  } catch (error) { console.error('Card fetch error:', error.message); return res.status(500).json({ message: 'Unable to load card details.' }) }
})

router.patch('/freeze', requireAuth, authorizeActiveAccount, async (req, res) => {
  const { frozen } = req.body
  if (typeof frozen !== 'boolean') return res.status(400).json({ message: 'Send frozen as true or false.' })
  try {
    const db = await getDb()
    const result = await db.collection('accounts').updateOne({ _id: asObjectId(req.session.accountId) }, { $set: { card_status: frozen ? 'FROZEN' : 'ACTIVE' } })
    if (!result.matchedCount) return res.status(404).json({ message: 'Account not found.' })
    return res.json({ message: frozen ? 'Card frozen.' : 'Card unfrozen.', card: await buildCardState(db, req.session.accountId) })
  } catch (error) { console.error('Card freeze error:', error.message); return res.status(500).json({ message: 'Unable to update card status. Please try again.' }) }
})

router.put('/limit', requireAuth, authorizeActiveAccount, async (req, res) => {
  const { daily_limit } = req.body
  const removing = daily_limit === null
  if (!removing && !isValidLimit(daily_limit)) return res.status(400).json({ message: `Enter a daily limit between 0.01 and ${MAX_DAILY_LIMIT}, with up to 2 decimal places.` })
  try {
    const db = await getDb()
    const result = await db.collection('accounts').updateOne({ _id: asObjectId(req.session.accountId) }, { $set: { card_daily_limit: removing ? null : money(daily_limit) } })
    if (!result.matchedCount) return res.status(404).json({ message: 'Account not found.' })
    return res.json({ message: removing ? 'Spending limit removed.' : 'Spending limit updated.', card: await buildCardState(db, req.session.accountId) })
  } catch (error) { console.error('Card limit error:', error.message); return res.status(500).json({ message: 'Unable to update spending limit. Please try again.' }) }
})
module.exports = router
