const mongoose = require('mongoose')
const bcrypt = require('bcrypt')

const customerSchema = new mongoose.Schema(
  {
    full_name: {
      type: String,
      required: [true, 'Full name is required.'],
      trim: true
    },
    email: {
      type: String,
      required: [true, 'Email is required.'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please enter a valid email address.']
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required.'],
      trim: true
    },
    pin_hash: {
      type: String,
      required: [true, 'PIN hash is required.']
    },
    role: {
      type: String,
      enum: ['CUSTOMER', 'ADMIN', 'MANAGER'],
      default: 'CUSTOMER'
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'PENDING_VERIFICATION', 'BLOCKED'],
      default: 'ACTIVE'
    },
    aadhaar_card: {
      type: String,
      default: null
    },
    pan_card: {
      type: String,
      default: null
    },
    aadhaar_original_name: {
      type: String,
      default: ''
    },
    pan_original_name: {
      type: String,
      default: ''
    },
    active_session_id: {
      type: String,
      default: null
    }
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
  }
)

// Instance method to compare PIN with bcrypt hash
// customerSchema.methods.comparePin = async function (candidatePin) {
//   if (!candidatePin || !this.pin_hash) return false
//   return bcrypt.compare(String(candidatePin), this.pin_hash)
// }

// Transform document to safe object omitting sensitive fields
customerSchema.methods.toSafeObject = function () {
  return {
    customer_id: String(this._id),
    full_name: this.full_name,
    email: this.email,
    phone: this.phone,
    role: this.role,
    status: this.status,
    aadhaar_card: this.aadhaar_card,
    pan_card: this.pan_card,
    aadhaar_original_name: this.aadhaar_original_name,
    pan_original_name: this.pan_original_name,
    created_at: this.created_at
  }
}

const Customer = mongoose.models.Customer || mongoose.model('Customer', customerSchema, 'customers')

module.exports = Customer
