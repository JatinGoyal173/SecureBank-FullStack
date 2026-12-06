const express = require('express')
const { getDb, getClient } = require('../config/db')
const requireAuth = require('../middleware/requireAuth')
const { getSpentToday } = require('../utils/cardUtils')
const { inferCategory } = require('../utils/sessionUtils')
const { asObjectId, money } = require('../utils/mongoUtils')

const router = express.Router()

function isValidAmount(amount) {
  if (
    amount === '' ||
    amount === null ||
    amount === undefined ||
    typeof amount === 'boolean'
  ) {
    return false
  }

  return (
    Number.isFinite(Number(amount)) &&
    Number(amount) > 0 &&
    /^\d+(\.\d{1,2})?$/.test(String(amount))
  )
}

function isValidAccountNumber(value) {
  return typeof value === 'string' && /^\d{16}$/.test(value)
}

function accountIdFromSession(req) {
  return asObjectId(req.session.accountId)
}

function idVariants(value) {
  if (!value) return []
  const str = String(value)
  const obj = asObjectId(value)
  return obj ? [str, obj] : [str]
}

function transactionDoc(
  account,
  type,
  amount,
  description,
  category,
  now = new Date()
) {
  return {
    account_id: String(account._id),
    transaction_type: type,
    amount: money(amount),
    description,
    category,
    created_at: now
  }
}

// DEPOSIT
router.post('/deposit', requireAuth, async (req, res) => {
  const { account_number, amount } = req.body

  if (
    !isValidAccountNumber(account_number) ||
    !isValidAmount(amount)
  ) {
    return res.status(400).json({
      message:
        'Enter a valid 16-digit account number and amount with up to 2 decimal places.'
    })
  }

  const value = money(amount)

  try {
    const db = await getDb()

    const account = await db.collection('accounts').findOne({
      _id: accountIdFromSession(req),
      account_number: String(account_number).trim(),
      customer_id: { $in: idVariants(req.session.customerId) }
    })

    if (!account) {
      return res.status(404).json({ message: 'Account not found.' })
    }

    if (account.status !== 'ACTIVE') {
      return res.status(403).json({
        message: 'This account is not active.'
      })
    }

    const updated = await db.collection('accounts').findOneAndUpdate(
      { _id: account._id, status: 'ACTIVE' },
      { $inc: { balance: value } },
      { returnDocument: 'after' }
    )

    if (!updated) {
      return res.status(403).json({
        message: 'This account is not active.'
      })
    }

    await db.collection('transactions').insertOne(
      transactionDoc(
        account,
        'DEPOSIT',
        value,
        'Cash deposit',
        'Income / Deposit'
      )
    )

    return res.json({
      message: 'Deposit successful.',
      account_number,
      deposited_amount: value.toFixed(2),
      balance: money(updated.balance)
    })
  } catch (error) {
    console.error('Deposit error:', error.message)

    return res.status(500).json({
      message: 'Deposit failed. Please try again.'
    })
  }
})

// WITHDRAW
router.post('/withdraw', requireAuth, async (req, res) => {
  const { account_number, amount } = req.body

  if (
    !isValidAccountNumber(account_number) ||
    !isValidAmount(amount)
  ) {
    return res.status(400).json({
      message:
        'Enter a valid 16-digit account number and withdrawal amount.'
    })
  }

  const value = money(amount)

  try {
    const db = await getDb()
    const accounts = db.collection('accounts')

    const account = await accounts.findOne({
      _id: accountIdFromSession(req),
      account_number: String(account_number).trim(),
      customer_id: { $in: idVariants(req.session.customerId) }
    })

    if (!account) {
      return res.status(404).json({ message: 'Account not found.' })
    }

    if (account.status !== 'ACTIVE') {
      return res.status(403).json({
        message: 'This account is not active.'
      })
    }

    const updated = await accounts.findOneAndUpdate(
      {
        _id: account._id,
        status: 'ACTIVE',
        balance: { $gte: value }
      },
      { $inc: { balance: -value } },
      { returnDocument: 'after' }
    )

    if (!updated) {
      return res.status(400).json({
        message: 'Insufficient balance.'
      })
    }

    await db.collection('transactions').insertOne(
      transactionDoc(
        account,
        'WITHDRAWAL',
        value,
        'Cash withdrawal',
        'Cash & ATM'
      )
    )

    return res.json({
      message: 'Withdrawal successful.',
      account_number,
      withdrawn_amount: value.toFixed(2),
      balance: money(updated.balance)
    })
  } catch (error) {
    console.error('Withdrawal error:', error.message)

    return res.status(500).json({
      message: 'Withdrawal failed. Please try again.'
    })
  }
})

// TRANSACTION HISTORY
router.get('/history', requireAuth, async (req, res) => {
  try {
    const db = await getDb()

    const transactions = await db
      .collection('transactions')
      .find({ account_id: { $in: idVariants(req.session.accountId) } })
      .sort({ created_at: -1 })
      .limit(500)
      .toArray()

    return res.json({
      transactions: transactions.map((t) => ({
        transaction_id: String(t._id),
        transaction_type: t.transaction_type,
        amount: t.amount,
        description: t.description,
        category: t.category,
        created_at: t.created_at
      }))
    })
  } catch (error) {
    console.error('Transaction history error:', error.message)

    return res.status(500).json({
      message: 'Unable to fetch transaction history.'
    })
  }
})

// SPENDING ANALYTICS
router.get('/analytics', requireAuth, async (req, res) => {
  const accountId = req.session.accountId

  const period = [
    'this_month',
    '30d',
    '90d',
    'all'
  ].includes(req.query.period)
    ? req.query.period
    : '30d'

  const now = new Date()
  let startDate = null
  let daysDivisor = 30

  if (period === 'this_month') {
    startDate = new Date(now.getFullYear(), now.getMonth(), 1)
    daysDivisor = Math.max(1, now.getDate())
  } else if (period === '30d') {
    startDate = new Date(now.getTime() - 30 * 86400000)
    daysDivisor = 30
  } else if (period === '90d') {
    startDate = new Date(now.getTime() - 90 * 86400000)
    daysDivisor = 90
  } else {
    daysDivisor = 60
  }

  const baseMatch = {
    account_id: { $in: idVariants(accountId) },
    ...(startDate ? { created_at: { $gte: startDate } } : {})
  }

  try {
    const db = await getDb()
    const coll = db.collection('transactions')

    // FIX: toArray() returns an array. Do not destructure it here.
    const allStats = await coll.aggregate([
      { $match: baseMatch },
      {
        $group: {
          _id: null,
          total_spending: {
            $sum: {
              $cond: [
                { $eq: ['$transaction_type', 'WITHDRAWAL'] },
                '$amount',
                0
              ]
            }
          },
          total_deposits: {
            $sum: {
              $cond: [
                { $eq: ['$transaction_type', 'DEPOSIT'] },
                '$amount',
                0
              ]
            }
          },
          spending_count: {
            $sum: {
              $cond: [
                { $eq: ['$transaction_type', 'WITHDRAWAL'] },
                1,
                0
              ]
            }
          },
          deposit_count: {
            $sum: {
              $cond: [
                { $eq: ['$transaction_type', 'DEPOSIT'] },
                1,
                0
              ]
            }
          },
          max_single_spend: {
            $max: {
              $cond: [
                { $eq: ['$transaction_type', 'WITHDRAWAL'] },
                '$amount',
                0
              ]
            }
          }
        }
      }
    ]).toArray()

    const s = allStats[0] || {
      total_spending: 0,
      total_deposits: 0,
      spending_count: 0,
      deposit_count: 0,
      max_single_spend: 0
    }

    const totalSpending = money(s.total_spending)
    const totalDeposits = money(s.total_deposits)
    const netSavings = money(totalDeposits - totalSpending)

    const savingsRate =
      totalDeposits > 0
        ? Number(((netSavings / totalDeposits) * 100).toFixed(1))
        : 0

    const dailyAverage = Number(
      (totalSpending / daysDivisor).toFixed(2)
    )

    const withdrawalsMatch = {
      ...baseMatch,
      transaction_type: 'WITHDRAWAL'
    }

    const categoryRows = await coll.aggregate([
      { $match: withdrawalsMatch },
      {
        $group: {
          _id: { $ifNull: ['$category', 'General'] },
          count: { $sum: 1 },
          total_amount: { $sum: '$amount' }
        }
      },
      { $sort: { total_amount: -1 } }
    ]).toArray()

    const categories = categoryRows.map((c) => ({
      name: c._id,
      count: c.count,
      amount: money(c.total_amount),
      percentage:
        totalSpending > 0
          ? Number(
              ((c.total_amount / totalSpending) * 100).toFixed(1)
            )
          : 0
    }))

    const trendRows = await coll.aggregate([
      { $match: baseMatch },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m-%d',
              date: '$created_at'
            }
          },
          spent: {
            $sum: {
              $cond: [
                { $eq: ['$transaction_type', 'WITHDRAWAL'] },
                '$amount',
                0
              ]
            }
          },
          deposited: {
            $sum: {
              $cond: [
                { $eq: ['$transaction_type', 'DEPOSIT'] },
                '$amount',
                0
              ]
            }
          },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]).toArray()

    const trends = trendRows.map((r) => ({
      date: r._id,
      spent: money(r.spent),
      deposited: money(r.deposited),
      count: r.count
    }))

    const topRows = await coll.aggregate([
      { $match: withdrawalsMatch },
      {
        $group: {
          _id: {
            description: '$description',
            category: { $ifNull: ['$category', 'General'] }
          },
          count: { $sum: 1 },
          total_amount: { $sum: '$amount' }
        }
      },
      { $sort: { total_amount: -1 } },
      { $limit: 5 }
    ]).toArray()

    const topMerchants = topRows.map((r) => ({
      description: r._id.description,
      category: r._id.category,
      count: r.count,
      amount: money(r.total_amount)
    }))

    const currentStart = new Date(
      now.getFullYear(),
      now.getMonth(),
      1
    )

    const previousStart = new Date(
      now.getFullYear(),
      now.getMonth() - 1,
      1
    )

    const current = await coll.aggregate([
      {
        $match: {
          account_id: { $in: idVariants(accountId) },
          transaction_type: 'WITHDRAWAL',
          created_at: { $gte: currentStart }
        }
      },
      {
        $group: {
          _id: null,
          spent: { $sum: '$amount' }
        }
      }
    ]).toArray()

    const previous = await coll.aggregate([
      {
        $match: {
          account_id: { $in: idVariants(accountId) },
          transaction_type: 'WITHDRAWAL',
          created_at: {
            $gte: previousStart,
            $lt: currentStart
          }
        }
      },
      {
        $group: {
          _id: null,
          spent: { $sum: '$amount' }
        }
      }
    ]).toArray()

    const curSpent = money(current[0]?.spent || 0)
    const prevSpent = money(previous[0]?.spent || 0)

    const momChangePct =
      prevSpent > 0
        ? Number(
            (((curSpent - prevSpent) / prevSpent) * 100).toFixed(1)
          )
        : null

    return res.json({
      period,
      summary: {
        total_spending: totalSpending,
        total_deposits: totalDeposits,
        net_savings: netSavings,
        savings_rate: savingsRate,
        daily_average: dailyAverage,
        spending_count: s.spending_count,
        deposit_count: s.deposit_count,
        max_single_spend: money(s.max_single_spend)
      },
      comparison: {
        current_month_spent: curSpent,
        previous_month_spent: prevSpent,
        month_over_month_change_pct: momChangePct
      },
      categories,
      trends,
      top_merchants: topMerchants
    })
  } catch (error) {
    console.error('Analytics error:', error)

    return res.status(500).json({
      message: 'Unable to calculate spending analytics.'
    })
  }
})

// FUND TRANSFER
router.post('/transfer', requireAuth, async (req, res) => {
  const { recipient_account_number, amount } = req.body

  if (
    !isValidAccountNumber(recipient_account_number) ||
    !isValidAmount(amount)
  ) {
    return res.status(400).json({
      message:
        'Enter a valid 16-digit recipient account number and amount.'
    })
  }

  const value = money(amount)

  if (
    recipient_account_number === req.body.account_number ||
    recipient_account_number === ''
  ) {
    return res.status(400).json({
      message: 'You cannot transfer money to your own account.'
    })
  }

  const client = getClient()
  const session = client.startSession()
  let updatedSender

  try {
    const db = await getDb()

    await session.withTransaction(async () => {
      const accounts = db.collection('accounts')

      const sender = await accounts.findOne(
        { _id: accountIdFromSession(req) },
        { session }
      )

      const recipient = await accounts.findOne(
        { account_number: recipient_account_number },
        { session }
      )

      if (!sender) throw new Error('SENDER_NOT_FOUND')
      if (!recipient) throw new Error('RECIPIENT_NOT_FOUND')

      if (String(sender._id) === String(recipient._id)) {
        throw new Error('SAME_ACCOUNT')
      }

      if (
        sender.status !== 'ACTIVE' ||
        recipient.status !== 'ACTIVE'
      ) {
        throw new Error('INACTIVE_ACCOUNT')
      }

      const debit = await accounts.updateOne(
        {
          _id: sender._id,
          status: 'ACTIVE',
          balance: { $gte: value }
        },
        { $inc: { balance: -value } },
        { session }
      )

      if (!debit.modifiedCount) {
        throw new Error('INSUFFICIENT_BALANCE')
      }

      const credit = await accounts.updateOne(
        { _id: recipient._id, status: 'ACTIVE' },
        { $inc: { balance: value } },
        { session }
      )

      if (!credit.modifiedCount) {
        throw new Error('INACTIVE_ACCOUNT')
      }

      const now = new Date()

      await db.collection('transactions').insertMany(
        [
          transactionDoc(
            sender,
            'WITHDRAWAL',
            value,
            `Fund transfer to account ${recipient_account_number}`,
            'Transfers',
            now
          ),
          transactionDoc(
            recipient,
            'DEPOSIT',
            value,
            `Fund transfer received from account ${sender.account_number}`,
            'Income / Transfers',
            now
          )
        ],
        { session }
      )

      updatedSender = await accounts.findOne(
        { _id: sender._id },
        { session }
      )
    })

    return res.json({
      message: 'Fund transfer successful.',
      recipient_account_number,
      transferred_amount: value.toFixed(2),
      balance: money(updatedSender.balance)
    })
  } catch (error) {
    const messages = {
      SENDER_NOT_FOUND: [
        404,
        'Your account was not found.'
      ],
      RECIPIENT_NOT_FOUND: [
        404,
        'Recipient account not found.'
      ],
      SAME_ACCOUNT: [
        400,
        'You cannot transfer money to your own account.'
      ],
      INACTIVE_ACCOUNT: [
        403,
        'Both accounts must be active to make a transfer.'
      ],
      INSUFFICIENT_BALANCE: [
        400,
        'Insufficient balance.'
      ]
    }

    if (messages[error.message]) {
      return res.status(messages[error.message][0]).json({
        message: messages[error.message][1]
      })
    }

    console.error('Fund transfer error:', error)

    return res.status(500).json({
      message: 'Fund transfer failed. Please try again.'
    })
  } finally {
    await session.endSession()
  }
})

// CARD PAYMENT
router.post('/card-payment', requireAuth, async (req, res) => {
  const { merchant_name, amount } = req.body

  if (
    typeof merchant_name !== 'string' ||
    merchant_name.trim().length < 2 ||
    merchant_name.trim().length > 100 ||
    !isValidAmount(amount)
  ) {
    return res.status(400).json({
      message: 'Enter a valid merchant name and payment amount.'
    })
  }

  const value = money(amount)
  const merchant = merchant_name.trim()
  const client = getClient()
  const session = client.startSession()
  let updatedAccount = null

  try {
    const db = await getDb()

    await session.withTransaction(async () => {
      const accounts = db.collection('accounts')

      const account = await accounts.findOne(
        { _id: accountIdFromSession(req) },
        { session }
      )

      if (!account) {
        throw Object.assign(new Error('ACCOUNT_NOT_FOUND'), { statusCode: 404, clientMessage: 'Account not found.' })
      }

      if (account.status !== 'ACTIVE') {
        throw Object.assign(new Error('INACTIVE_ACCOUNT'), { statusCode: 403, clientMessage: 'Your account is not active.' })
      }

      if (account.card_status === 'FROZEN') {
        throw Object.assign(new Error('CARD_FROZEN'), { statusCode: 403, clientMessage: 'Your card is frozen. Unfreeze it to make payments.' })
      }

      if (
        account.card_daily_limit !== null &&
        account.card_daily_limit !== undefined
      ) {
        const spentToday = await getSpentToday(db, account._id, session)
        const dailyLimit = Number(account.card_daily_limit)

        if (spentToday + value > dailyLimit) {
          throw Object.assign(new Error('DAILY_LIMIT_EXCEEDED'), {
            statusCode: 403,
            clientMessage: `This payment exceeds your daily card limit of ₹${dailyLimit.toFixed(2)}. You can spend ₹${Math.max(
              0,
              dailyLimit - spentToday
            ).toFixed(2)} more today.`
          })
        }
      }

      const updated = await accounts.findOneAndUpdate(
        {
          _id: account._id,
          status: 'ACTIVE',
          balance: { $gte: value },
          card_status: { $ne: 'FROZEN' }
        },
        { $inc: { balance: -value } },
        { returnDocument: 'after', session }
      )

      if (!updated) {
        throw Object.assign(new Error('INSUFFICIENT_OR_CHANGED'), {
          statusCode: 400,
          clientMessage: 'Insufficient balance or card settings changed. Please try again.'
        })
      }

      const category = inferCategory(`Card payment to ${merchant}`, 'WITHDRAWAL')

      await db.collection('transactions').insertOne(
        transactionDoc(
          account,
          'WITHDRAWAL',
          value,
          `Card payment to ${merchant}`,
          category
        ),
        { session }
      )

      updatedAccount = updated
    })

    return res.json({
      message: 'Card payment successful.',
      merchant_name: merchant,
      paid_amount: value.toFixed(2),
      balance: money(updatedAccount.balance)
    })
  } catch (error) {
    if (error.statusCode && error.clientMessage) {
      return res.status(error.statusCode).json({
        message: error.clientMessage
      })
    }

    console.error('Card payment error:', error)

    return res.status(500).json({
      message: 'Card payment failed. Please try again.'
    })
  } finally {
    await session.endSession()
  }
})

module.exports = router