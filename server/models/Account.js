
const mongoose = require('mongoose')

const accountSchema = new mongoose.Schema(
  {
    customer_id: {
      type: mongoose.Schema.Types.Mixed,
      ref: 'Customer',
      required: [true, 'Customer ID is required.'],
      unique: true
    },
    account_number: {
      type: String,
      required: [true, 'Account number is required.'],
      unique: true,
      match: [/^\d{16}$/, 'Account number must be 16 numeric digits.']
    },
    account_type: {
      type: String,
      enum: ['SAVINGS', 'CURRENT'],
      default: 'SAVINGS'
    },
    balance: {
      type: Number,
      default: 0,
      min: [0, 'Balance cannot be negative.']
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'BLOCKED', 'CLOSED'],
      default: 'ACTIVE'
    },
    card_status: {
      type: String,
      enum: ['ACTIVE', 'FROZEN'],
      default: 'ACTIVE'
    },
    card_daily_limit: {
      type: Number,
      default: null
    }
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
  }
)

const Account = mongoose.models.Account || mongoose.model('Account', accountSchema, 'accounts')

module.exports = Account
