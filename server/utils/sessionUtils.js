
// Helper utilities for session tracking, device recognition, and categorization

function parseUserAgent(ua) {
  if (!ua) {
    return {
      browser: 'Web Browser',
      os: 'Unknown OS',
      device: 'Computer / Browser'
    }
  }

  let browser = 'Web Browser'
  let os = 'Unknown OS'
  let device = 'Desktop'

  // Device & OS
  if (/iPad/i.test(ua)) {
    os = 'iPadOS'
    device = 'Apple iPad'
  } else if (/iPhone/i.test(ua)) {
    os = 'iOS'
    device = 'Apple iPhone'
  } else if (/Android/i.test(ua)) {
    os = 'Android'
    device = /Mobile/i.test(ua) ? 'Android Mobile' : 'Android Tablet'
  } else if (/Macintosh|Mac OS X/i.test(ua)) {
    os = 'macOS'
    device = 'Apple Mac'
  } else if (/Windows NT 10.0/i.test(ua)) {
    os = 'Windows 10/11'
    device = 'Windows PC'
  } else if (/Windows/i.test(ua)) {
    os = 'Windows'
    device = 'Windows PC'
  } else if (/Linux/i.test(ua)) {
    os = 'Linux'
    device = 'Linux Computer'
  }

  // Browser
  if (/Edg\//i.test(ua)) {
    browser = 'Microsoft Edge'
  } else if (/OPR\//i.test(ua) || /Opera/i.test(ua)) {
    browser = 'Opera'
  } else if (/Chrome\//i.test(ua)) {
    browser = 'Google Chrome'
  } else if (/Safari\//i.test(ua) && !/Chrome/i.test(ua)) {
    browser = 'Apple Safari'
  } else if (/Firefox\//i.test(ua)) {
    browser = 'Mozilla Firefox'
  } else if (/Postman/i.test(ua)) {
    browser = 'Postman'
  }

  return { browser, os, device }
}

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for']
  let ip = forwarded
    ? forwarded.split(',')[0].trim()
    : (req.socket && req.socket.remoteAddress) || req.ip || '127.0.0.1'

  if (ip === '::1' || ip === '::ffff:127.0.0.1') {
    ip = '127.0.0.1'
  }
  return ip
}

function inferCategory(description, transactionType) {
  const text = (description || '').toLowerCase()

  if (text.includes('amazon') || text.includes('flipkart') || text.includes('shopping') || text.includes('store') || text.includes('market') || text.includes('myntra') || text.includes('retail')) {
    return 'Shopping & Retail'
  }
  if (text.includes('food') || text.includes('starbucks') || text.includes('cafe') || text.includes('restaurant') || text.includes('swiggy') || text.includes('zomato') || text.includes('mcdonald') || text.includes('pizza') || text.includes('coffee') || text.includes('grocery')) {
    return 'Food & Dining'
  }
  if (text.includes('bill') || text.includes('recharge') || text.includes('electric') || text.includes('wifi') || text.includes('utility') || text.includes('water') || text.includes('rent')) {
    return 'Bills & Utilities'
  }
  if (text.includes('netflix') || text.includes('spotify') || text.includes('prime') || text.includes('cinema') || text.includes('movie') || text.includes('steam') || text.includes('entertainment')) {
    return 'Entertainment'
  }
  if (text.includes('fund transfer to') || text.includes('transfer to')) {
    return 'Transfers'
  }
  if (text.includes('fund transfer received') || text.includes('transfer received')) {
    return 'Income / Transfers'
  }
  if (text.includes('cash withdrawal') || (transactionType === 'WITHDRAWAL' && text.includes('withdrawal'))) {
    return 'Cash & ATM'
  }
  if (text.includes('cash deposit') || transactionType === 'DEPOSIT') {
    return 'Income / Deposit'
  }
  if (text.includes('card payment to')) {
    return 'Shopping & Retail'
  }

  return 'General'
}

module.exports = {
  parseUserAgent,
  getClientIp,
  inferCategory
}
