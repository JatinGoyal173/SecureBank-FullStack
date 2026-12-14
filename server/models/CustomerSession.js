const mongoose = require('mongoose')

// const customerSessionSchema = new mongoose.Schema(
//   {
//     session_id: {
//       type: String,
//       required: true,
//       index: true
//     },
//     customer_id: {
//       type: mongoose.Schema.Types.ObjectId,
//       ref: 'Customer',
//       required: true,
//       index: true
    },
    ip_address: {
      type: String,
      default: '127.0.0.1'
    },
    user_agent: {
      type: String,
      default: ''
    },
    device_name: {
      type: String,
      default: 'Unknown Device'
    },
    browser: {
      type: String,
      default: 'Unknown Browser'
    },
    os: {
      type: String,
      default: 'Unknown OS'
    },
    is_active: {
      type: Boolean,
      default: true
    },
    last_active: {
      type: Date,
      default: Date.now
    },
    revoked_at: {
      type: Date,
      default: null
    },
    revoked_reason: {
      type: String,
      default: null
    }
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
  }
)

const CustomerSession = mongoose.models.CustomerSession || mongoose.model('CustomerSession', customerSessionSchema, 'customer_sessions')

module.exports = CustomerSession
