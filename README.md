# SecureBank Full Stack (MongoDB)

SecureBank is a React/Vite frontend with a Node.js/Express API and MongoDB Atlas database.

## Requirements

- Node.js 18 or newer
- A MongoDB Atlas cluster (or a local MongoDB server)

## 1. Configure MongoDB Atlas

1. In Atlas, create a database user with read/write access to the database.
2. Add your current IP address under Network Access.
3. Copy the Node.js driver connection string from **Connect → Drivers**.
4. In `server`, create a `.env` file with `PORT`, `MONGODB_URI`, `MONGODB_DB`, `CLIENT_ORIGIN`, `NODE_ENV`, and a long random `SESSION_SECRET` (32+ characters).
5. Replace `<username>`, `<password>`, and `<cluster-host>` with your actual values. URL-encode special characters in the password. Never commit or share `.env`.

The app uses the database `secure_db` by default (configurable via `MONGODB_DB`). MongoDB creates the database and collections when the first records are saved. Indexes are created at backend startup.

## 2. Install dependencies

Open a terminal in the project root:

```bash
cd server
npm install
npm run dev
```

The API starts on `http://localhost:5000`. Open `http://localhost:5000/api/test-db` to check the database connection.

Open a second terminal:

```bash
cd client
npm install
npm run dev
```

The frontend normally starts at `http://localhost:5173`.

## Collections

- `customers`: customer profile, bcrypt PIN hash, and current session ID
- `accounts`: account number, balance, status, and card settings
- `transactions`: deposits, withdrawals, transfers, and card payments
- `customer_sessions`: session/device history and single-session enforcement
- `express_sessions`: persistent Express login sessions stored via `connect-mongo`

## Important notes

- This is an educational/demo banking application, not production banking software.
- Fund transfers and card payments use MongoDB transactions, which require a replica-set cluster (such as MongoDB Atlas) rather than a standalone local MongoDB server.
- Express sessions are stored in MongoDB (`express_sessions`), so active login sessions survive backend restarts. For a deployed app, ensure `NODE_ENV=production`, HTTPS, and a 32+ character `SESSION_SECRET`.
- The existing MySQL database is not automatically imported. New registrations go to MongoDB. If you need old MySQL data, migrate it separately before using the MongoDB version.
