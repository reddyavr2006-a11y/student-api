# Student Management System — Project Report

## Cover details

- **Course:** BASDLI507 — AI Assisted Software Development Lab
- **Institution:** Atria Institute of Technology
- **Project title:** Student Management System
- **Student name:** [Enter student name]
- **Student/register number:** [Enter register number]
- **Faculty/guide:** [Enter faculty name]
- **Submission date:** [Enter date]

## Abstract

This project implements a student-management application intended to replace spreadsheet-based handling of student records with a web interface and REST API backed by MongoDB. The system supports student record creation, retrieval, replacement, partial update, and deletion. It also provides search, sorting, and pagination, together with email-based account registration, password hashing, access-token authentication, and rotating refresh tokens. The frontend is built with React and Vite; the backend uses Node.js, Express, and Mongoose.

## 1. Introduction

Student information kept in separate spreadsheets can be difficult to search, update consistently, and protect from accidental changes. This project provides a central MongoDB-backed store and a browser dashboard for managing records. The API separates persistence and validation from the user interface, allowing both the frontend and API clients such as Postman to use the same operations.

## 2. Objectives

- Build a REST API and browser interface for student records.
- Store validated student data in MongoDB using Mongoose.
- Implement student CRUD operations, search, sorting, and pagination.
- Protect write operations with authentication.
- Hash user passwords and avoid storing refresh tokens in plaintext.
- Validate the core backend behavior with automated tests and provide a repeatable API test collection.

## 3. Scope and requirements coverage

| Course exercise | Implemented capability |
|---|---|
| B1 — Server | Express application, local server entry point, health endpoint, Vercel entry point |
| B2 — Model | Mongoose Student and User models with validation and timestamps |
| B3 — CRUD | Create, list, read, replace, partially update, and delete student records |
| B4 — Querying | Case-insensitive search, sorting, and bounded pagination |
| B5 — Authentication | Registration, login, signed access tokens, and refresh-token rotation |

Student reads are public in this implementation. Creating, updating, and deleting student records requires a valid access token.

## 4. System design

The application has three main parts:

1. **React/Vite frontend:** registration/login forms and the student-management dashboard.
2. **Express REST API:** authentication and student routes, request validation, CORS controls, security headers, and rate limits.
3. **MongoDB database:** Mongoose persists user accounts and student records.

The frontend calls the API over HTTP. The API validates requests, applies the relevant authorization checks, and reads or writes documents through Mongoose. MongoDB can be run locally for development or configured through `MONGO_URI` to use an appropriately secured hosted deployment.

## 5. Data design

### Student

Each student record contains:

- `name`: required, trimmed string.
- `rollNumber`: required and unique.
- `email`: required, normalized, and unique.
- `marks`: array of subject/score pairs; scores are constrained to 0–100.
- `enrolledAt`: enrollment date, defaulting to the current date.
- `isActive`: active-status flag, defaulting to true.
- `createdAt` and `updatedAt`: timestamps managed by Mongoose.

### User

User accounts contain a name, normalized unique email, password hash, and current refresh-token hash. Password and refresh-token hash fields are excluded from normal reads. Passwords are hashed with bcrypt before persistence.

## 6. API behavior

| Method | Route | Description |
|---|---|---|
| `GET` | `/health` | Reports whether the MongoDB connection is ready |
| `POST` | `/api/auth/register` | Creates an account |
| `POST` | `/api/auth/login` | Verifies credentials and issues access/refresh tokens |
| `POST` | `/api/auth/refresh` | Validates and rotates the refresh-token pair |
| `GET` | `/api/students` | Lists student records with optional query controls |
| `GET` | `/api/students/:id` | Reads a student by MongoDB ID |
| `POST` | `/api/students` | Creates a student; authentication required |
| `PUT` | `/api/students/:id` | Replaces a student; authentication required |
| `PATCH` | `/api/students/:id` | Updates supplied fields; authentication required |
| `DELETE` | `/api/students/:id` | Deletes a student; authentication required |

The student list supports `page`, `limit`, `search`, `sort`, and `order`. Search matches name, email, or roll number without treating user-supplied regex metacharacters as patterns. Invalid query values return a client error. Duplicate student identifiers return a conflict response.

## 7. Authentication and safeguards

- Registration and login use email addresses and validate password length.
- bcrypt hashes account passwords.
- Access tokens are signed with `JWT_SECRET` and expire after seven days.
- Refresh tokens are signed with a separate `JWT_REFRESH_SECRET`, expire after 30 days, and rotate when used.
- Only a SHA-256 hash of the current refresh token is stored; an old or replayed token is rejected.
- Student write routes require an access token with the expected token type.
- Request bodies and sorting options are constrained to known fields.
- Helmet, a CORS allowlist, request-size limits, and rate limits are configured.
- Unexpected server failures return a generic message instead of exposing database details.

Secrets belong in an ignored local `.env` file or the deployment platform's secret settings; they must not be included in this report or committed to source control.

## 8. Frontend

The React/Vite interface provides account registration and login, a student dashboard, student create/edit/delete workflows, search, pagination, and sorting. It handles access-token refresh and communicates with the API using `VITE_API_URL`. The UI is configured to run locally alongside the backend.

## 9. Testing and verification

The backend test suite uses Jest and Supertest. The final run after the dependency update completed with **6 test suites and 24 tests passing**.

| Test area | Behaviors covered |
|---|---|
| Database connection | Concurrent requests share an in-flight connection attempt; failed attempts can be retried |
| Models | Defaults, normalization, timestamps, required fields, hidden credentials, and score limits |
| Application | Health status, unknown routes, write authorization, and registration validation |
| Authentication | Password hashing, token lifetimes, refresh rotation/replay rejection, malformed tokens |
| Student routes | CRUD semantics, ID validation, update validation, search, pagination, and sorting |
| Security | CORS behavior, NoSQL-shaped input rejection, and generic server errors |

The frontend production build and local browser integration flow were also verified during implementation. The Postman collection and its scripts were structurally validated, but the collection was not run inside the Postman desktop client.

At final validation, `npm audit --omit=dev` reported no production dependency vulnerabilities. The full dependency audit reported 18 moderate findings in development-only dependencies associated with the Jest tooling (`glob`/`minimatch`). They remain documented rather than applying a forced version change that npm indicated would alter the Jest version outside the declared range.

## 10. Setup and operation

1. Install a supported Node.js version and npm.
2. Start local MongoDB or provision a MongoDB Atlas database.
3. Copy `.env.example` to `.env`; configure `MONGO_URI` and replace both JWT secret placeholders with distinct random values.
4. Run `npm ci` and `npm run dev` from the repository root.
5. Confirm `GET http://localhost:3001/health` reports a connected database.
6. In `frontend`, copy `.env.example` to `.env`, run `npm ci`, and run `npm run dev`.
7. Import `postman/Student Management API.postman_collection.json` into Postman for manual API checks. Use disposable test data and never run destructive requests against production.

Detailed Postman setup and request examples are in [`postman-guide.md`](postman-guide.md).

## 11. Limitations and future work

- Local development uses a MongoDB URI supplied through environment configuration; no Atlas deployment credentials were provided for this project completion.
- Manual Postman execution and screenshots must be captured in the user's own environment.
- The previously configured public deployment URL is retained in the README, but its availability was not rechecked during local validation.
- Existing accounts created against an older username-based schema may need a migration or re-registration after the email-based authentication change.
- A production deployment should configure its exact frontend origin, database permissions, network access, and secret values in the hosting provider.
- Future improvements could include role-based access, automated database migrations, and additional deployment-level integration monitoring.

## 12. Conclusion

The project delivers a full-stack student-management solution with a MongoDB-backed REST API, authenticated write operations, query features, a browser interface, and automated backend tests. The documented setup and Postman collection support local demonstration and further manual verification. Deployment-specific credentials, Postman desktop execution, and genuine screenshots remain environment-dependent tasks rather than claims of completed evidence.

## Screenshot placeholders

Replace each placeholder with a real screenshot from the running application before submission. Do not use mockups as evidence of a working feature.

### Figure 1 — Authentication screen

**[Screenshot placeholder: capture the running frontend registration or login screen.]**

### Figure 2 — Student dashboard

**[Screenshot placeholder: capture the student list with search or sorting visible.]**

### Figure 3 — Student record operation

**[Screenshot placeholder: capture a successful create, edit, or delete result in the frontend.]**

### Figure 4 — API verification

**[Screenshot placeholder: capture a successful local Postman request and response.]**

### Figure 5 — Automated tests

**[Screenshot placeholder: capture the terminal output showing the Jest suite passing.]**
