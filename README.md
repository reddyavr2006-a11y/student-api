# Student Management System — BASDLI507

A full-stack student-management application built for the BASDLI507 AI Assisted Software Development Lab. It provides a React interface and an Express REST API backed by MongoDB, with authenticated student writes, search, sorting, pagination, and refreshable JWT sessions.

> **Configured deployment URL:** https://student-apii.vercel.app
> The URL is retained from the project configuration; its current availability was not verified as part of the local test run.

## Features

- Student records with name, unique roll number, unique email, marks, enrollment date, and active status.
- Student list search across name, email, and roll number, plus validated sorting and pagination.
- Registration and login using email and bcrypt-hashed passwords.
- Seven-day access tokens and rotating 30-day refresh tokens.
- React/Vite dashboard for authentication and student record management.
- Health endpoint, request validation, CORS allowlisting, security headers, and rate limits.
- Postman collection and Jest/Supertest tests.

## Requirements

- Node.js 20.19+ or 22.12+.
- npm.
- MongoDB running locally, or a MongoDB Atlas connection URI.

## Run the backend locally

From the repository root, copy the example environment file and edit the local copy:

```powershell
Copy-Item .env.example .env
```

Set `MONGO_URI` to your MongoDB connection string. The example uses:

```text
mongodb://127.0.0.1:27017/student_api
```

Replace both JWT placeholders with different, long random values. Do not commit `.env` or share its contents.

Install dependencies and start the API:

```powershell
npm ci
npm run dev
```

The API listens on port `3001` by default. Check that MongoDB is connected:

```powershell
Invoke-RestMethod http://localhost:3001/health
```

The response is HTTP 200 with `status: "ok"` and `database: "connected"` when the database is ready.

## Run the frontend

In a second terminal:

```powershell
Set-Location frontend
Copy-Item .env.example .env
npm ci
npm run dev
```

Open the local address printed by Vite (normally `http://127.0.0.1:5173`). The frontend API address is controlled by `VITE_API_URL` in `frontend/.env`; it defaults to `http://localhost:3001`.

To create a production frontend bundle, run from `frontend`:

```powershell
npm run build
```

## API reference

Base URL for local development: `http://localhost:3001`

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/health` | Public | API and MongoDB readiness |
| `POST` | `/api/auth/register` | Public | Register with name, email, and password |
| `POST` | `/api/auth/login` | Public | Log in and receive access/refresh tokens |
| `POST` | `/api/auth/refresh` | Public | Rotate a refresh token |
| `GET` | `/api/students` | Public | List, search, sort, and paginate students |
| `GET` | `/api/students/:id` | Public | Read one student |
| `POST` | `/api/students` | Bearer access token | Create a student |
| `PUT` | `/api/students/:id` | Bearer access token | Replace a student |
| `PATCH` | `/api/students/:id` | Bearer access token | Partially update a student |
| `DELETE` | `/api/students/:id` | Bearer access token | Delete a student |

### Authentication example

Register with `POST /api/auth/register`:

```json
{
  "name": "Alex Student",
  "email": "alex@example.com",
  "password": "replace-with-a-local-test-password"
}
```

Log in at `POST /api/auth/login`; send the returned access token on student write requests:

```text
Authorization: Bearer <accessToken>
```

Send the latest refresh token to `POST /api/auth/refresh` to rotate the token pair. Reusing an older refresh token is rejected.

### Student list query

- `page`: positive integer; defaults to `1`.
- `limit`: integer from `1` to `100`; defaults to `10`.
- `search`: case-insensitive text matched against name, email, and roll number.
- `sort`: one of `name`, `rollNumber`, `email`, `enrolledAt`, `isActive`, or `marks`.
- `order`: `asc` or `desc`; defaults to ascending when a sort field is supplied.
- With no sort field, records are ordered by `enrolledAt` descending. `sort=marks` sorts by nested mark scores.

Example:

```text
GET /api/students?page=1&limit=10&search=alex&sort=name&order=asc
```

The list response includes `success`, `data`, `total`, `page`, `limit`, and `totalPages`.

## Tests and API collection

Run the backend tests and syntax checks from the repository root:

```powershell
npm test
npm run check
```

The test suite uses Jest and Supertest. Import [`postman/Student Management API.postman_collection.json`](postman/Student%20Management%20API.postman_collection.json) into Postman and follow the setup and safe-test guidance in [`docs/postman-guide.md`](docs/postman-guide.md). Use a disposable local database for requests that create or delete data; do not run write tests against production.

## Configuration

Backend variables are documented in `.env.example`:

| Variable | Purpose |
|---|---|
| `PORT` | Local HTTP port; defaults to `3001` |
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` | Secret used to sign access tokens |
| `JWT_REFRESH_SECRET` | Separate secret used to sign refresh tokens |
| `CORS_ORIGIN` | Comma-separated list of permitted browser origins |
| `NODE_ENV` | Runtime environment |

For Atlas, create a database user with only the permissions the app requires and configure network access for the deployment. Keep credentials and signing secrets in the hosting provider's environment settings, not in source control.

## Security and known validation status

- Student write routes require a valid access token; authentication endpoints are rate-limited separately.
- Request fields and sort fields are allow-listed, scalar inputs are validated, and search text is escaped before regex use.
- Passwords are bcrypt-hashed. Only a hash of the current refresh token is stored.
- CORS is restricted to the configured origins. Helmet supplies security headers.
- `npm audit --omit=dev` reported no production dependency vulnerabilities at the time of final validation. The full audit still reports 18 moderate advisories in the development dependency tree (including `glob`/`minimatch` under the Jest tooling). Avoid `npm audit fix --force`: npm proposed changing the Jest version outside the declared range. Recheck the audit after compatible upstream updates.

## Project layout

```text
api/                 Vercel serverless entry
docs/                Postman guide and academic project report
frontend/            React/Vite application
middleware/          JWT access-token middleware
models/              Mongoose Student and User models
postman/             API test collection
routes/              Authentication and student API routes
test/                Jest/Supertest suites
app.js               Express application and middleware
db.js                Shared MongoDB connection logic
server.js            Local API entry point
```

## Course coverage

- **B1:** server setup and REST API.
- **B2:** Mongoose models and MongoDB persistence.
- **B3:** student CRUD operations.
- **B4:** pagination, filtering/search, and sorting.
- **B5:** JWT authentication.

Course: BASDLI507 — AI Assisted Software Development Lab

Institution: Atria Institute of Technology

See [`docs/project-report.md`](docs/project-report.md) for the academic report draft and clearly marked screenshot placeholders.
