# Empora – Firebase → Node.js Migration Plan
## Part 2: API Endpoints – Complete Reference

**Base URL:** `https://api.empora.com/v1`  
**Auth:** Bearer JWT in `Authorization` header for all protected routes.  
**Roles:** `admin` (company), `employee`

---

## MODULE 1: Authentication

| Method | Endpoint | Role | Description |
|---|---|---|---|
| POST | `/auth/login` | Public | Login (admin or employee) |
| POST | `/auth/register-company` | Public | Register new company |
| POST | `/auth/logout` | Any | Invalidate refresh token |
| POST | `/auth/refresh-token` | Any | Get new access token |
| POST | `/auth/forgot-password` | Public | Send password reset email |
| POST | `/auth/reset-password` | Public | Reset password via token |
| POST | `/auth/change-password` | Any | Change own password |
| POST | `/auth/change-password-first-login` | Any | First-login forced password change |
| GET | `/auth/me` | Any | Get current user profile |

### POST `/auth/login`
**Request:**
```json
{ "email": "admin@company.com", "password": "Pass@123" }
```
**Response:**
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJ...",
    "refreshToken": "abc...",
    "user": {
      "id": "uuid", "email": "...", "fullName": "...",
      "role": "admin", "isFirstLogin": true, "status": "active"
    }
  }
}
```

### POST `/auth/register-company`
**Request (multipart/form-data):**
```
companyName, email, industryType, gstNumber, cinNumber, panNumber,
companyAddress, contactNumber, logo (file), gstCertificate (file),
panCardDoc (file), cinCertificate (file), addressProof (file),
directorIdProof (file), msmeCertificate (file, optional)
```
**Response:** `201 Created` with company data + credentials emailed.

---

## MODULE 2: Company / Admin

| Method | Endpoint | Role | Description |
|---|---|---|---|
| GET | `/company/profile` | admin | Get company profile |
| PUT | `/company/profile` | admin | Update company profile |
| PUT | `/company/logo` | admin | Upload/update company logo |
| GET | `/company/stats` | admin | Dashboard stats |
| GET | `/company/settings` | admin | Get company settings |
| PUT | `/company/settings` | admin | Update settings (shift times etc.) |

### GET `/company/stats`
**Response:**
```json
{
  "data": {
    "totalEmployees": 45, "activeEmployees": 38,
    "inactiveEmployees": 5, "pendingEmployees": 2, "contractors": 10
  }
}
```

---

## MODULE 3: Employee Management

| Method | Endpoint | Role | Description |
|---|---|---|---|
| POST | `/employees` | admin | Create employee (sends credentials email) |
| GET | `/employees` | admin | List employees (filter: status, type, search) |
| GET | `/employees/:id` | admin/employee | Get employee by ID |
| PUT | `/employees/:id` | admin | Update employee details |
| PUT | `/employees/:id/status` | admin | Activate / deactivate employee |
| DELETE | `/employees/:id` | admin | Soft-delete employee |
| GET | `/employees/:id/profile` | employee | Get own profile |
| PUT | `/employees/:id/profile` | employee | Update own profile (bank, PAN, Aadhaar) |
| PUT | `/employees/:id/profile-image` | employee | Upload profile image |
| PUT | `/employees/:id/complete-profile` | employee | Mark profile as completed |
| PUT | `/employees/:id/fcm-token` | Any | Update push notification token |
| PUT | `/employees/:id/bank-details` | admin | Clear/update bank details |
| PUT | `/employees/:id/verify-documents` | admin | Update document verification status |
| GET | `/employees/check-email` | admin | Check email uniqueness |

### POST `/employees`
**Request:**
```json
{
  "fullName": "John Doe", "email": "john@co.com", "phone": "9876543210",
  "employeeType": "employee", "currentCTC": 600000,
  "department": "Engineering", "designation": "Developer",
  "shiftStart": "09:00", "shiftEnd": "18:00",
  "sickAllowance": 10, "casualAllowance": 12, "earnedAllowance": 15,
  "status": "active"
}
```
**Response `201`:**
```json
{
  "data": {
    "id": "uuid", "employeeId": "EMP-2025-001",
    "email": "john@co.com", "tempPassword": "123456",
    "message": "Credentials sent to employee email."
  }
}
```

### GET `/employees` (Admin – paginated + filtered)
**Query Params:** `?status=active&type=employee&search=john&page=1&limit=20`  
**Response:**
```json
{
  "data": [ { /* UserModel fields */ } ],
  "pagination": { "page": 1, "limit": 20, "total": 45, "pages": 3 }
}
```

---

## MODULE 4: Task Management

| Method | Endpoint | Role | Description |
|---|---|---|---|
| POST | `/tasks` | admin | Create company task |
| POST | `/tasks/self` | employee | Create self-assigned task (goes to review) |
| GET | `/tasks` | admin | Get all tasks for company (filters: status, type, employeeId, date range) |
| GET | `/tasks/my` | employee | Get own tasks |
| GET | `/tasks/:id` | any | Get task by ID |
| PUT | `/tasks/:id` | admin | Edit task |
| DELETE | `/tasks/:id` | admin | Delete task |
| PUT | `/tasks/:id/status` | any | Update task status |
| PUT | `/tasks/:id/verify` | admin | Verify/reject task (self-tasks) |
| GET | `/tasks/admin/date` | admin | Tasks on a specific date |
| GET | `/tasks/admin/range` | admin | Tasks in date range |
| GET | `/tasks/pending-verification` | admin | Self-tasks pending admin verification |

### POST `/tasks`
**Request:**
```json
{
  "title": "Fix login bug", "description": "...",
  "assignedToId": "emp-uuid", "assignedToName": "John Doe",
  "priority": "high", "deadline": "2025-07-01",
  "estimatedHours": 4.0, "projectId": "proj-uuid",
  "category": "Development", "department": "Engineering"
}
```

### PUT `/tasks/:id/verify`
**Request:**
```json
{ "verificationStatus": "approved", "comment": "Good work!" }
```

---

## MODULE 5: Attendance Management

| Method | Endpoint | Role | Description |
|---|---|---|---|
| GET | `/attendance/my` | employee | Own attendance history (month/year filter) |
| GET | `/attendance/my/stats` | employee | Monthly attendance summary |
| POST | `/attendance/submit` | employee | Submit attendance with task hours |
| GET | `/attendance` | admin | All employee attendance (date range) |
| GET | `/attendance/:employeeId` | admin | Specific employee attendance |
| GET | `/attendance/:employeeId/calculate` | admin | Calculate attendance for a date |
| PUT | `/attendance/:id` | admin | Manually override attendance record |

### POST `/attendance/submit`
**Request:**
```json
{
  "date": "2025-06-10",
  "todayCompletedHours": { "task-uuid-1": 3.0, "task-uuid-2": 2.5 },
  "previousPendingHours": { "task-uuid-3": 4.0 },
  "completedTaskIds": ["task-uuid-1"],
  "customStatus": null,
  "customTotalHours": null
}
```
**Response `200`:**
```json
{
  "data": {
    "attendanceId": "att-uuid",
    "status": "present",
    "totalHours": 5.5,
    "verificationRequestsCreated": 1
  }
}
```

---

## MODULE 6: Verification Requests

| Method | Endpoint | Role | Description |
|---|---|---|---|
| POST | `/verifications` | employee | Submit task hours for verification |
| GET | `/verifications` | admin | All pending verifications for company |
| GET | `/verifications/my` | employee | Own verification requests |
| PUT | `/verifications/:id/approve` | admin | Approve hour verification |
| PUT | `/verifications/:id/reject` | admin | Reject hour verification |

### POST `/verifications`
**Request:**
```json
{
  "taskId": "uuid", "taskTitle": "Fix login bug",
  "hours": 3.5, "type": "task_hours"
}
```

### PUT `/verifications/:id/approve`
**Request:**
```json
{ "comment": "Verified. Hours approved." }
```

---

## MODULE 7: Leave Management

| Method | Endpoint | Role | Description |
|---|---|---|---|
| POST | `/leaves` | employee | Submit leave request |
| GET | `/leaves/my` | employee | Own leave requests |
| GET | `/leaves` | admin | All leave requests for company |
| PUT | `/leaves/:id/approve` | admin | Approve leave |
| PUT | `/leaves/:id/reject` | admin | Reject leave |
| GET | `/leaves/balance/:employeeId` | admin/employee | Leave balance |

### POST `/leaves`
**Request:**
```json
{
  "leaveType": "sick", "startDate": "2025-06-15", "endDate": "2025-06-16",
  "reason": "Fever"
}
```

---

## MODULE 8: Project Management

| Method | Endpoint | Role | Description |
|---|---|---|---|
| POST | `/projects` | admin | Create project |
| GET | `/projects` | admin | List all projects for company |
| GET | `/projects/active` | admin/employee | Active projects (for task assignment) |
| GET | `/projects/:id` | any | Get project by ID |
| PUT | `/projects/:id` | admin | Update project |
| DELETE | `/projects/:id` | admin | Delete project |

### POST `/projects`
**Request:**
```json
{
  "name": "Empora V2", "description": "...",
  "status": "active", "dueDate": "2025-12-31"
}
```

---

## MODULE 9: Notifications

| Method | Endpoint | Role | Description |
|---|---|---|---|
| GET | `/notifications` | any | Get own notifications (paginated) |
| PUT | `/notifications/:id/read` | any | Mark notification as read |
| PUT | `/notifications/read-all` | any | Mark all as read |
| POST | `/notifications/send` | admin | Send notification to employee(s) |
| DELETE | `/notifications/:id` | any | Delete a notification |

### POST `/notifications/send` (Internal or Admin trigger)
**Request:**
```json
{
  "targetUserIds": ["emp-uuid-1", "emp-uuid-2"],
  "title": "Task Assigned", "body": "You have a new task.",
  "type": "task_assigned"
}
```

---

## MODULE 10: File Uploads

| Method | Endpoint | Role | Description |
|---|---|---|---|
| POST | `/uploads/profile-image` | any | Upload profile image → Supabase |
| POST | `/uploads/cv` | employee | Upload CV → Supabase |
| POST | `/uploads/document` | employee | Upload employee document |
| POST | `/uploads/company-document` | admin | Upload company document |
| DELETE | `/uploads/file` | any | Delete a file by URL |

**Request (multipart/form-data):** `file` field + optional `type` field.  
**Response:**
```json
{ "data": { "url": "https://supabase.../storage/v1/object/public/..." } }
```

---

## MODULE 11: Audit Logs

| Method | Endpoint | Role | Description |
|---|---|---|---|
| GET | `/audit-logs` | admin | Paginated audit logs for company |
| GET | `/audit-logs/recent` | admin | Last 20 logs |
| POST | `/audit-logs` | admin (internal) | Create audit log entry |

---

## MODULE 12: Reports & Analytics

| Method | Endpoint | Role | Description |
|---|---|---|---|
| GET | `/reports/attendance` | admin | Attendance report (date range, employee) |
| GET | `/reports/tasks` | admin | Task completion stats |
| GET | `/reports/leaves` | admin | Leave usage report |
| GET | `/reports/employee-performance` | admin | Per-employee performance summary |
| GET | `/reports/export/attendance` | admin | Export attendance as CSV |
| GET | `/reports/export/tasks` | admin | Export tasks as CSV |

### GET `/reports/attendance?startDate=2025-06-01&endDate=2025-06-30&employeeId=optional`
**Response:**
```json
{
  "data": {
    "summary": { "present": 20, "absent": 2, "halfDay": 3, "leave": 1 },
    "records": [ { /* AttendanceModel */ } ]
  }
}
```

---

## Standard API Response Format

### Success
```json
{
  "success": true,
  "data": { },
  "message": "Operation successful",
  "pagination": { "page": 1, "limit": 20, "total": 100 }
}
```

### Error
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Email is required",
    "details": [ ]
  }
}
```

### HTTP Status Codes
| Code | Meaning |
|---|---|
| 200 | OK |
| 201 | Created |
| 400 | Bad Request / Validation Error |
| 401 | Unauthorized (missing/invalid token) |
| 403 | Forbidden (insufficient role) |
| 404 | Not Found |
| 409 | Conflict (email already exists) |
| 422 | Unprocessable Entity |
| 500 | Internal Server Error |
