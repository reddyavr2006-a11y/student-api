# Postman API Testing Guide

This guide uses the reusable collection at [`postman/Student Management API.postman_collection.json`](../postman/Student%20Management%20API.postman_collection.json). The examples target the local server and use clearly fake `.invalid` email addresses.

## Before testing

1. Start MongoDB and configure the backend `.env`.
2. Start the API with `npm run dev`; check `GET http://localhost:3001/health` returns HTTP 200.
3. In Postman, choose **Import** and select the collection JSON file.
4. Open the collection's variables and set:
   - `baseUrl`: `http://localhost:3001`
   - `testEmail`: a new email for the test account
   - `testPassword`: a local-only password of at least 8 characters
   - `studentRollNumber` and `studentEmail`: values not already in the database
5. Run requests in order: **Health**, **Register**, **Login**, then **Student CRUD**. Login and create requests save their returned tokens and student ID as collection variables.

Do not run write tests against production or a database containing records you care about. For repeated runs, choose new test email, roll number, and student email values.

## Request reference

All JSON requests use `Content-Type: application/json`. Student write routes require `Authorization: Bearer {{accessToken}}`; student reads and health checks are public.

| Request | Method and URL | Body / headers | Expected result |
|---|---|---|---|
| Health | `GET {{baseUrl}}/health` | None | 200; `{ "status": "ok", "database": "connected" }` |
| Register | `POST {{baseUrl}}/api/auth/register` | `{"name":"Postman Tester","email":"unique@example.invalid","password":"ReplaceMe-Local-Test-123!"}` | 201; user `id`, `name`, and `email`, never the password |
| Login | `POST {{baseUrl}}/api/auth/login` | `{"email":"unique@example.invalid","password":"ReplaceMe-Local-Test-123!"}` | 200; `accessToken` and `refreshToken` |
| Refresh | `POST {{baseUrl}}/api/auth/refresh` | `{"refreshToken":"{{refreshToken}}"}` | 200; new token pair; old refresh token is no longer valid |
| Create student | `POST {{baseUrl}}/api/students` | Bearer access token; `{"name":"Sample Student","rollNumber":"R-100","email":"sample@example.invalid","marks":[{"subject":"Math","score":88}]}` | 201; created record and its ID |
| List students | `GET {{baseUrl}}/api/students?page=1&limit=10` | None | 200; `success`, `data`, `total`, `page`, `limit`, `totalPages` |
| Get student | `GET {{baseUrl}}/api/students/{{studentId}}` | None | 200 and student data |
| Replace student | `PUT {{baseUrl}}/api/students/{{studentId}}` | Bearer access token; all required fields plus any optional values to keep | 200 and replacement record |
| Partially update | `PATCH {{baseUrl}}/api/students/{{studentId}}` | Bearer access token; e.g. `{"isActive":false}` | 200 and updated record |
| Delete student | `DELETE {{baseUrl}}/api/students/{{studentId}}` | Bearer access token | 200; `{ "success": true, "data": { "id": "..." } }` |
| Search by name | `GET {{baseUrl}}/api/students?search=Rahul` | None | 200; matches name case-insensitively |
| Search by email | `GET {{baseUrl}}/api/students?search=sample@example.invalid` | None | 200; matches email case-insensitively |
| Search by roll number | `GET {{baseUrl}}/api/students?search=R-100` | None | 200; matches roll number case-insensitively |
| Sort | `GET {{baseUrl}}/api/students?sort=name&order=asc` | None | 200; sorted results |
| Pagination | `GET {{baseUrl}}/api/students?page=2&limit=5` | None | 200; page 2 with up to 5 records |

`sort` accepts `name`, `rollNumber`, `email`, `enrolledAt`, `isActive`, or `marks`. `sort=marks` sorts by nested scores. `order` accepts `asc` or `desc`; the default sort is `enrolledAt` descending. Limits must be from 1 to 100.

## Negative test cases

| Test | Request | Expected status |
|---|---|---:|
| Invalid registration email | Register with `"email":"not-an-email"` | 400 |
| Missing student fields | Authenticated create with only `{"name":"Incomplete"}` | 400 |
| Duplicate roll number | Create a second student using the first student's roll number | 409 |
| Duplicate student email | Create a second student using the first student's email | 409 |
| Invalid student ID | `GET {{baseUrl}}/api/students/not-a-valid-id` | 400 |
| Student does not exist | GET a valid ObjectId that is not in the database | 404 |
| Wrong password | Login with the correct email and wrong password | 401 |
| Missing access token | Authenticated write without the Authorization header | 401 |
| Invalid access token | Authenticated write with `Authorization: Bearer invalid.access.token` | 401 |
| Expired access token | Use the locally generated `expiredAccessToken` variable below | 401 |
| Invalid refresh token | `POST /api/auth/refresh` with `{"refreshToken":"not-a-valid-token"}` | 401 |
| Invalid marks | Create/update using a score below 0 or above 100 | 400 |
| Invalid pagination | `GET /api/students?page=0&limit=101` | 400 |
| Invalid sorting | `GET /api/students?sort=password&order=sideways` | 400 |

### Generate a signed expired access token locally

The API correctly rejects an expired token only if it was signed with the configured access-token secret. Generate one locally from the backend project root (do not paste secrets into online token tools):

```powershell
node --input-type=module -e "import 'dotenv/config'; import jwt from 'jsonwebtoken'; console.log(jwt.sign({ id: '507f1f77bcf86cd799439011', type: 'access' }, process.env.JWT_SECRET, { expiresIn: '-1s' }));"
```

Copy the printed token into the Postman collection variable `expiredAccessToken`, then run **Expired access token is rejected**. The generated token is already expired and cannot authenticate.

## Refresh-token behavior

Login and refresh return an access token (7-day lifetime) and a refresh token (30-day lifetime). Refresh tokens rotate on use; only the latest token hash for a user is accepted. Update the collection's `refreshToken` variable from the refresh response before attempting another refresh.
