const mongoose = require('mongoose')

// function asObjectId(value) {
//   if (!value) return null
//   if (value instanceof mongoose.Types.ObjectId) return value
//   if (typeof value === 'string' && mongoose.Types.ObjectId.isValid(value)) {
//     return new mongoose.Types.ObjectId(value)
//   }
//   return null
// }

// function publicId(value) {
//   return value == null ? null : String(value)
// }

// function money(value) {
//   return Math.round((Number(value) + Number.EPSILON) * 100) / 100
// }

function dateValue(value) {
  return value instanceof Date ? value : new Date(value)
}

module.exports = { asObjectId, publicId, money, dateValue }
