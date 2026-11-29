# PeopleDesk

A minimal MERN HR management system. Phase 1 provides the project scaffolding only; MongoDB and backend authentication are configured; HR features and the login interface will be implemented in later phases.

## Requirements

Node.js 20.19+ (or 22.12+) and npm. Use a current Node LTS release.

## Setup

From the project root, install dependencies:

```sh
cd frontend && npm install && cd ..
cd backend && npm install && cd ..
```

Copy `backend/.env.example` to `backend/.env`. Do not commit `.env`.

In separate terminals run:

```sh
cd backend && npm run dev
```

```sh
cd frontend && npm run dev
```

Open the Vite URL printed in the terminal. Visit `http://localhost:5000/api/health` to check the backend. Vite proxies `/api` requests to port 5000 during development; if you change the backend port, update `frontend/vite.config.js` too.

To check the production frontend build, run `cd frontend && npm run build`. This phase does not connect to MongoDB or provide production-ready API security.

## Phase 2: MongoDB setup

Set `MONGODB_URI` in `backend/.env` to an Atlas connection string with a database user and password. Keep this file private. URL-encode reserved characters in the username or password. In Atlas, permit your development machine's IP address and grant the database user appropriate access to `hrmsDB`.

Run `npm run dev` in `backend`. The server starts listening only after connecting and creating model indexes. `GET /api/health` reports database connectivity. The API now exposes authentication endpoints; model CRUD operations will be added in later phases.

Calendar dates are stored as `YYYY-MM-DD` strings. Attendance days use UTC: a check-in is assigned to its UTC date. Check-in and check-out times are stored as MongoDB dates (UTC instants). Leave and joining dates are calendar dates without a time. An overnight check-out remains on the original check-in record.

User records use a `passwordHash` field; The admin seed script hashes passwords with bcrypt before saving them; future employee creation must do the same. Never save a plaintext password. Unique indexes prevent duplicate employee IDs, emails and daily attendance, once indexes have been created successfully.

## Phase 3: Authentication

Generate a strong random JWT secret and set `JWT_SECRET` in `backend/.env`. The server requires at least 32 bytes. Never commit or disclose it. Run the backend from its own directory so dotenv loads that file.

Create an admin only from a trusted backend terminal. On macOS/Linux (bash), enter your own values and type the password privately:

```sh
cd backend
export ADMIN_EMPLOYEE_ID='ADMIN-001'
export ADMIN_NAME='Administrator'
export ADMIN_EMAIL='admin@example.com'
read -rsp 'Admin password (12–72 UTF-8 bytes): ' ADMIN_PASSWORD; echo
export ADMIN_PASSWORD
npm run seed:admin
unset ADMIN_PASSWORD ADMIN_EMPLOYEE_ID ADMIN_NAME ADMIN_EMAIL
```

Use a unique email and employee ID; the script refuses duplicates and never promotes existing users. Choose a strong unique password. The seed runs with your MongoDB credentials and must never be exposed as a public endpoint.

Run `npm run test:auth` in `backend` to exercise the real login and authorization middleware. It writes two randomly named temporary test users to the configured MongoDB database and removes them afterward. If interrupted, manually remove accounts whose emails start with `phase3-admin-` or `phase3-employee-` after confirming they are test accounts.

`POST /api/auth/login` accepts JSON with `email` and `password`; `GET /api/auth/me` requires `Authorization: Bearer <token>`. Login returns an eight-hour JWT. There is no registration endpoint. Employee creation and UI logout are later phases. Token logout/revocation is not implemented yet; deleting a client-held token does not invalidate a copied token. Disabling a user immediately prevents use of their tokens.

Login rate limiting is in-memory per server process and resets on restart. For multi-instance production deployment, use a shared rate-limit store and configure Express proxy trust for your specific infrastructure. HTTPS and restrictive production CORS/origin settings are required before deployment.

## Phase 4: Frontend login and layout

Start the API (`cd backend && npm run dev`) and Vite (`cd frontend && npm run dev`) in separate terminals, then open the Vite URL. Use an admin account created by `npm run seed:admin`; employee login uses the same form after an admin has created an employee account. Login is proxied through Vite to the backend. A failed connection during session restoration offers Retry or Sign out.

The dashboard currently displays real authenticated account details, not statistics. Dashboard statistics remain unavailable until their respective phase. Grey sidebar items are intentionally non-interactive.

JWTs are stored in browser localStorage for this MVP. They are readable by JavaScript and therefore exposed to XSS; use strict content security policies and avoid unsafe HTML, or move to a carefully designed secure HttpOnly cookie approach before production. Sign out deletes the local token but does not revoke a copied token on the server.

## Phase 5: Employee management

Admins can open Employees to add, edit, search, filter and delete employee accounts. Creation requires an initial password of 12–72 UTF-8 bytes; share it securely. Password reset is not implemented yet. Only admins can call employee endpoints; employees cannot access them.

The API exposes `GET /api/employees`, `POST /api/employees`, and `GET`, `PUT`, `DELETE /api/employees/:id`. PUT replaces all editable employee fields and does not change the password or role. The list supports `search` (name, email or employee ID) and `department` query parameters.

Deletion is blocked if the employee already has attendance or leave records; set the account inactive to preserve history. Deletion and check-in now use transactions that coordinate through the employee document. Leave creation uses the same coordination to prevent races with deletion. Inactive employees cannot log in.

To run the integration test, start the backend and run `npm run test:employees` in `backend`. It temporarily writes uniquely named test data into the configured MongoDB database and cleans it up. If interrupted, check for test accounts with emails beginning `phase5-admin-` or `phase5-employee-` and remove confirmed test data manually. Optionally set `TEST_API_URL` (default `http://localhost:5000/api`).

## Phase 6: Attendance

An employee can open Attendance to check in, check out and view their own history. Check-in uses the server clock and the UTC date; only one check-in per employee per UTC day is allowed. An open shift must be checked out before another check-in, even after midnight. Check-out closes the open shift, so overnight work remains on the check-in date. Both time and date displays are UTC.

Admins can select a UTC date and view attendance for currently active employees whose joining dates are on or before that date (or are unspecified). Present means a check-in exists; absent means no check-in was recorded. This does not account for leave, holidays, weekends, or historical changes in account status and is not a historical headcount snapshot. Future dates cannot be selected. Admins cannot check in or view employee-only personal history APIs; employees cannot access the admin overview.

Routes: `POST /api/attendance/check-in`, `PUT /api/attendance/check-out`, and `GET /api/attendance/my` are employee-only; `GET /api/attendance?date=YYYY-MM-DD` is admin-only. The date parameter defaults to today in UTC. The unique MongoDB index prevents duplicate employee/date records, and check-out uses an atomic update. Check-in and employee deletion use MongoDB transactions and require a replica set (MongoDB Atlas supports this). Leave creation also coordinates on the user document in a transaction.

With the backend running, run `npm run test:attendance` in `backend`. It temporarily creates test users and attendance records in the configured database and removes them. If interrupted, inspect accounts with `phase6-` email prefixes and clean up only confirmed test records.

## Phase 7: Leave management

Employees can submit Casual, Sick or Annual Leave requests and view only their own history. Dates are inclusive `YYYY-MM-DD` calendar dates, and past dates are permitted for retrospective requests. Start and end dates must be valid and ordered; a non-empty reason of at most 1,000 characters is required. This MVP does not calculate leave balances or reject overlapping requests.

Admins can view all requests, filter by status and approve or reject Pending requests. A decision is final in this MVP: concurrent or repeated decisions receive a conflict response. Employees cannot choose another employee or set a status. Leave creation coordinates with employee deletion using a MongoDB transaction.

Employee routes: `POST /api/leaves` and `GET /api/leaves/my`. Admin routes: `GET /api/leaves` with optional `status=Pending|Approved|Rejected` and `PUT /api/leaves/:id/status` with JSON `{ "status": "Approved" }` or `{ "status": "Rejected" }`. All routes require authentication.

Start the backend and run `npm run test:leaves` in `backend`. The test temporarily writes uniquely named accounts and leave requests to the configured database and cleans them up. If interrupted, inspect `phase7-` email prefixes and remove only confirmed test data.
