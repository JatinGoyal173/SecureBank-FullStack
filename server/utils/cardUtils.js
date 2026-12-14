
const { asObjectId } = require('./mongoUtils')

async function getSpentToday(db, accountId, session = null) {
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  const str = String(accountId)
  const obj = asObjectId(accountId)
  const idVariants = obj ? [str, obj] : [str]

  const options = session ? { session } : {}
  const result = await db.collection('transactions').aggregate([
    {
      $match: {
        account_id: { $in: idVariants },
        transaction_type: 'WITHDRAWAL',
        description: { $regex: /^Card payment to / },
        created_at: { $gte: start }
      }
    },
    { $group: { _id: null, spent: { $sum: '$amount' } } }
  ], options).toArray()
  return Number(result[0]?.spent || 0)
}

module.exports = { getSpentToday }
