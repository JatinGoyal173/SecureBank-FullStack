const mongoose = require('mongoose')

// const transactionSchema = new mongoose.Schema(
//   {
//     account_id: {
//       type: mongoose.Schema.Types.ObjectId,
//       ref: 'Account',
//       required: [true, 'Account ID is required.'],
//       index: true
//     },
//     transaction_type: {
//       type: String,
//       enum: ['DEPOSIT', 'WITHDRAWAL', 'TRANSFER'],
//       required: [true, 'Transaction type is required.']
//     },
//     amount: {
//       type: Number,
//       required: [true, 'Amount is required.'],
//       min: [0.01, 'Amount must be greater than zero.']
//     },
    description: {
      type: String,
      required: [true, 'Description is required.'],
      trim: true
    },
    category: {
      type: String,
      default: 'General',
      trim: true
    }
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
  }
)

const Transaction = mongoose.models.Transaction || mongoose.model('Transaction', transactionSchema, 'transactions')

module.exports = Transaction
