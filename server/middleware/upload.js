const multer = require('multer')
const path = require('path')
const fs = require('fs')

// Directory where Aadhaar and PAN card photos will be stored
const uploadDir = path.join(__dirname, '..', 'uploads', 'documents')
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true })
}

// Multer disk storage configuration
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadDir)
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase()
    const sanitizedField = file.fieldname.replace(/[^a-zA-Z0-9_-]/g, '')
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`
    cb(null, `${sanitizedField}-${uniqueSuffix}${ext}`)
  }
})

// File filter: only allow photos/images (JPG, JPEG, PNG, WEBP) and PDF
const fileFilter = (_req, file, cb) => {
  const allowedExtensions = /^\.(jpg|jpeg|png|webp|pdf)$/i
  const ext = path.extname(file.originalname).toLowerCase()
  const isImageMime = file.mimetype.startsWith('image/') || file.mimetype === 'application/pdf'

  if (allowedExtensions.test(ext) && isImageMime) {
    cb(null, true)
  } else {
    cb(new Error(`Invalid file type for ${file.fieldname}. Only JPG, JPEG, PNG, WEBP photos and PDFs are allowed.`))
  }
}

// Multer instance with 5MB file size limit
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB per document
  }
})

// Middleware accepting both aadhaar_card and pan_card fields
const kycUpload = upload.fields([
  { name: 'aadhaar_card', maxCount: 1 },
  { name: 'pan_card', maxCount: 1 }
])

// Error-handling wrapper for Multer
function handleKycUpload(req, res, next) {
  kycUpload(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ message: 'File too large. Maximum allowed size is 5MB per document.' })
      }
      if (err.code === 'LIMIT_UNEXPECTED_FILE') {
        return res.status(400).json({ message: `Unexpected upload field: ${err.field}. Please use aadhaar_card and pan_card.` })
      }
      return res.status(400).json({ message: `Upload error: ${err.message}` })
    }
    if (err) {
      return res.status(400).json({ message: err.message })
    }
    next()
  })
}

// Helper to clean up uploaded files if registration fails
function deleteUploadedFiles(files) {
  if (!files) return
  const fileArray = Array.isArray(files)
    ? files
    : Object.values(files).flat()

  for (const file of fileArray) {
    if (file && file.path && fs.existsSync(file.path)) {
      try {
        fs.unlinkSync(file.path)
      } catch (err) {
        console.error('Error deleting file:', file.path, err.message)
      }
    }
  }
}

module.exports = {
  handleKycUpload,
  deleteUploadedFiles,
  uploadDir
}
