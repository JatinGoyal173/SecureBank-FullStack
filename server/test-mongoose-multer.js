const path = require('path')
const fs = require('fs')
require('dotenv').config()

const { connectDB, mongoose } = require('./config/db')
const app = require('./server')
const { Customer, Account, CustomerSession } = require('./models')

let server
let port
let baseUrl

async function runTests() {
  console.log('--- STARTING MONGOOSE & MULTER INTEGRATION TEST ---')

  await connectDB()
  console.log('✓ Connected to MongoDB via Mongoose')

  await new Promise((resolve) => {
    server = app.listen(0, () => {
      port = server.address().port
      baseUrl = `http://localhost:${port}`
      console.log(`✓ Test server running on ${baseUrl}`)
      resolve()
    })
  })

  // Create temporary dummy image buffers for Aadhaar and PAN card upload testing
  const aadhaarBlob = new Blob([Buffer.from('fake-aadhaar-image-binary-data')], { type: 'image/png' })
  const panBlob = new Blob([Buffer.from('fake-pan-image-binary-data')], { type: 'image/png' })

  const testEmail = `testuser_${Date.now()}@example.com`
  const testPin = '4321'
  let createdAccountNumber = ''
  let sessionCookie = ''

  try {
    // 1. Test Multer KYC Upload and Account Registration
    console.log('\n1. Testing Account Registration with Multer Aadhaar & PAN photo upload...')
    const form = new FormData()
    form.append('full_name', 'Rahul Sharma')
    form.append('email', testEmail)
    form.append('phone', '9876543210')
    form.append('pin', testPin)
    form.append('aadhaar_card', aadhaarBlob, 'aadhaar_card.png')
    form.append('pan_card', panBlob, 'pan_card.png')

    const registerRes = await fetch(`${baseUrl}/api/customers/register`, {
      method: 'POST',
      body: form
    })

    const registerData = await registerRes.json()
    console.log(`Register status: ${registerRes.status}`, registerData)

    if (registerRes.status !== 201) {
      throw new Error(`Registration failed: ${JSON.stringify(registerData)}`)
    }

    createdAccountNumber = registerData.account_number
    console.log(`✓ Account created successfully! Account number: ${createdAccountNumber}`)
    console.log(`✓ Aadhaar saved at: ${registerData.documents.aadhaar_card}`)
    console.log(`✓ PAN saved at: ${registerData.documents.pan_card}`)

    // Verify files exist in filesystem
    const aadhaarDiskPath = path.join(__dirname, registerData.documents.aadhaar_card)
    const panDiskPath = path.join(__dirname, registerData.documents.pan_card)
    if (!fs.existsSync(aadhaarDiskPath) || !fs.existsSync(panDiskPath)) {
      throw new Error('Uploaded files were not saved to disk by Multer!')
    }
    console.log('✓ Verified uploaded files exist on disk in uploads/documents/')

    // Verify Customer document in Mongoose
    const customerInDb = await Customer.findOne({ email: testEmail })
    if (!customerInDb) throw new Error('Customer was not saved in Mongoose!')
    if (customerInDb.role !== 'CUSTOMER') throw new Error('Customer role default was not CUSTOMER!')
    console.log(`✓ Mongoose Customer document verified: ${customerInDb.full_name}, Role: ${customerInDb.role}`)

    // 2. Test Authentication (Login) using Mongoose
    console.log('\n2. Testing Authentication (Login) with Mongoose...')
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ account_number: createdAccountNumber, pin: testPin })
    })

    const setCookieHeader = loginRes.headers.get('set-cookie')
    if (setCookieHeader) {
      sessionCookie = setCookieHeader.split(';')[0]
    }

    const loginData = await loginRes.json()
    console.log(`Login status: ${loginRes.status}`, loginData)
    if (loginRes.status !== 200) {
      throw new Error(`Login failed: ${JSON.stringify(loginData)}`)
    }
    console.log(`✓ Authentication succeeded! Session cookie: ${sessionCookie}`)
    console.log(`✓ Customer KYC status in auth payload: ${loginData.customer.kyc_verified}`)

    // 3. Test Authenticated Access to Uploaded Documents
    console.log('\n3. Testing Authenticated Access to Uploaded Document Photos...')
    const unauthRes = await fetch(`${baseUrl}${registerData.documents.aadhaar_card}`)
    console.log(`Unauthenticated document fetch status: ${unauthRes.status}`)
    if (unauthRes.status !== 401) throw new Error(`Expected 401 for unauthenticated KYC access, got: ${unauthRes.status}`)
    console.log('✓ Correctly blocked unauthenticated access to KYC document with 401')

    const authDocRes = await fetch(`${baseUrl}${registerData.documents.aadhaar_card}`, {
      headers: { Cookie: sessionCookie }
    })
    console.log(`Authenticated document fetch status: ${authDocRes.status}`)
    if (authDocRes.status !== 200) throw new Error('Authenticated KYC document fetch failed!')
    console.log('✓ Successfully retrieved uploaded photo via authenticated HTTP GET')

    // 4. Test Authenticated Profile Route
    console.log('\n4. Testing /api/auth/me and /api/security/profile...')
    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: sessionCookie }
    })
    const meData = await meRes.json()
    console.log(`/api/auth/me status: ${meRes.status}`, meData)
    if (meRes.status !== 200) throw new Error('Auth profile check failed!')
    console.log('✓ Authenticated profile verified via Mongoose')

    // 5. Test Role-Based Authorization
    console.log('\n5. Testing Role-Based Authorization middleware...')
    // Normal CUSTOMER trying to access ADMIN-only endpoint
    const adminResCustomer = await fetch(`${baseUrl}/api/customers/admin/all`, {
      headers: { Cookie: sessionCookie }
    })
    const adminCustomerData = await adminResCustomer.json()
    console.log(`Access as CUSTOMER status: ${adminResCustomer.status}`, adminCustomerData)
    if (adminResCustomer.status === 403) {
      console.log('✓ Role Authorization correctly blocked unauthorized customer with 403 Forbidden!')
    } else {
      throw new Error(`Expected 403 Forbidden for customer, got: ${adminResCustomer.status}`)
    }

    // Now update customer role to ADMIN via Mongoose and test again
    console.log('\nUpdating customer role to ADMIN in Mongoose...')
    await Customer.updateOne({ _id: customerInDb._id }, { $set: { role: 'ADMIN' } })

    const adminResAdmin = await fetch(`${baseUrl}/api/customers/admin/all`, {
      headers: { Cookie: sessionCookie }
    })
    const adminAdminData = await adminResAdmin.json()
    console.log(`Access as ADMIN status: ${adminResAdmin.status}`, { customerCount: adminAdminData.customers?.length })
    if (adminResAdmin.status === 200) {
      console.log('✓ Role Authorization correctly granted access to ADMIN with 200 OK!')
    } else {
      throw new Error(`Expected 200 OK for admin, got: ${adminResAdmin.status}`)
    }

    console.log('\n--- ALL MONGOOSE, MULTER, AUTHENTICATION & AUTHORIZATION TESTS PASSED! ---')
  } finally {
    // Clean up test customer from DB
    const cust = await Customer.findOne({ email: testEmail })
    if (cust) {
      const aadhaarDisk = path.join(__dirname, cust.aadhaar_card)
      const panDisk = path.join(__dirname, cust.pan_card)
      if (fs.existsSync(aadhaarDisk)) fs.unlinkSync(aadhaarDisk)
      if (fs.existsSync(panDisk)) fs.unlinkSync(panDisk)
      await Account.deleteMany({ customer_id: cust._id })
      await CustomerSession.deleteMany({ customer_id: cust._id })
      await Customer.deleteOne({ _id: cust._id })
      console.log('✓ Cleaned up test database records and uploaded files.')
    }

    if (server) server.close()
    await mongoose.disconnect()
    console.log('✓ Server closed and Mongoose disconnected.')
  }
}

runTests().catch((err) => {
  console.error('Test execution failed:', err)
  process.exit(1)
})
