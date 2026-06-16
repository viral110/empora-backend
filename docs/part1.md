# Empora – Firebase → Node.js Migration Plan
## Part 1: Architecture, Firebase Inventory & Database Schema

---

## 1. System Architecture Overview

### Current Architecture (Firebase)
```
Flutter Apps (Empora Company + Empora Employee)
        │
        ├── Firebase Auth         (login, register, password reset)
        ├── Cloud Firestore       (all data storage, real-time streams)
        ├── Firebase Storage      (profile images, employee docs)
        ├── Cloud Functions       (scaffolded, minimal usage)
        ├── OneSignal             (push + email notifications via REST)
        ├── Supabase Storage      (CV files, company logos, company docs)
        └── Brevo (Sendinblue)    (transactional email via REST)
```

### Target Architecture (Node.js API)
```
Flutter Apps
        │  (HTTP via Dio + JWT Bearer Token)
        ▼
Node.js REST API (Express.js)
        ├── /auth           – JWT auth, bcrypt password hashing
        ├── /companies      – company/admin management
        ├── /employees      – employee CRUD
        ├── /attendance     – attendance records
        ├── /tasks          – task management + verification
        ├── /projects       – project management
        ├── /leaves         – leave requests
        ├── /notifications  – in-app notifications
        ├── /audit-logs     – audit trail
        ├── /uploads        – file upload (Multer + Cloudinary/S3/Supabase)
        └── /reports        – analytics & exports
        │
        ├── MySQL / PostgreSQL  (primary data store)
        ├── Supabase Storage    (file storage – reuse existing)
        ├── OneSignal REST      (push notifications – reuse)
        └── Brevo REST          (email – reuse)
```

---

## 2. Firebase Features Inventory (Both Projects)

| Firebase Service | Usage | Module |
|---|---|---|
| `firebase_auth` | Email/password login, register, password reset, re-auth | Auth |
| `cloud_firestore` | All CRUD + real-time streams | All modules |
| `firebase_storage` | Profile image uploads (legacy, partially replaced) | Profile, Documents |
| `cloud_functions` | Scaffolded only – no deployed functions | N/A |
| `Firebase secondary app` | Create employees/companies without logging out admin | Auth |

### Third-Party Services Used
| Service | SDK/Method | Purpose | Node.js Alternative |
|---|---|---|---|
| **OneSignal** | REST API (`/v1/notifications`) | Push + email notifications | Keep OneSignal REST; call from backend |
| **Supabase Storage** | `supabase_flutter` | CV, logos, company docs | Keep Supabase Storage; upload from Node.js |
| **Brevo (Sendinblue)** | REST API (`/v3/smtp/email`) | Transactional email | Keep Brevo; call from Node.js |

---

## 3. Firestore Collections & Data Models

### Collections Identified (from `AppConstants`)
| Firestore Collection | Purpose |
|---|---|
| `admins` | Company/admin user profiles |
| `employees` | Employee user profiles |
| `attendance` | Daily attendance records |
| `tasks` | Task assignments and self-tasks |
| `projects` | Project records |
| `leave_requests` | Employee leave requests |
| `verification_requests` | Hour/task verification requests |
| `audit_logs` | System audit trail |
| `notifications` | In-app notifications |
| `admins/{id}/recent_activity` | Per-admin recent activity subcollection |

### Key Field Relationships
- `employees.adminId` → `admins.id` (company owns employees)
- `tasks.adminId` → `admins.id`
- `tasks.assignedToId` → `employees.id`
- `tasks.projectId` → `projects.id`
- `attendance.userId` → `employees.id`
- `attendance.adminId` → `admins.id`
- `leave_requests.employeeId` → `employees.id`
- `verification_requests.employeeId` → `employees.id`
- `verification_requests.taskId` → `tasks.id`
- `audit_logs.performedBy` → `admins.id`

---

## 4. Database Schema Design (PostgreSQL / MySQL)

### Table: `companies` (formerly `admins` collection)
```sql
CREATE TABLE companies (
  id             VARCHAR(36)   PRIMARY KEY,
  company_name   VARCHAR(255)  NOT NULL,
  email          VARCHAR(255)  NOT NULL UNIQUE,
  phone          VARCHAR(20),
  password_hash  VARCHAR(255)  NOT NULL,
  status         ENUM('unverified','active','inactive','suspended') DEFAULT 'unverified',
  industry_type  VARCHAR(100),
  gst_number     VARCHAR(20),
  cin_number     VARCHAR(30),
  pan_number     VARCHAR(20),
  company_address TEXT,
  company_logo   TEXT,
  gst_certificate     TEXT,
  pan_card_doc        TEXT,
  cin_certificate     TEXT,
  msme_certificate    TEXT,
  address_proof       TEXT,
  director_id_proof   TEXT,
  is_first_login      BOOLEAN  DEFAULT TRUE,
  profile_completed   BOOLEAN  DEFAULT FALSE,
  shift_start    VARCHAR(10)  DEFAULT '09:00',
  shift_end      VARCHAR(10)  DEFAULT '18:00',
  fcm_token      TEXT,
  created_at     TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  last_login     TIMESTAMP
);
```

### Table: `employees`
```sql
CREATE TABLE employees (
  id                   VARCHAR(36)  PRIMARY KEY,
  employee_id          VARCHAR(50)  UNIQUE,      -- e.g. EMP-2025-001
  full_name            VARCHAR(255) NOT NULL,
  email                VARCHAR(255) NOT NULL UNIQUE,
  phone                VARCHAR(20),
  password_hash        VARCHAR(255) NOT NULL,
  role                 ENUM('employee','contractor') DEFAULT 'employee',
  employee_type        ENUM('employee','contractor') DEFAULT 'employee',
  current_ctc          DECIMAL(12,2) DEFAULT 0,
  status               ENUM('pending','active','inactive','probation','deleted') DEFAULT 'pending',
  company_id           VARCHAR(36)  NOT NULL,
  department           VARCHAR(100),
  designation          VARCHAR(100),
  shift_start          VARCHAR(10)  DEFAULT '09:00',
  shift_end            VARCHAR(10)  DEFAULT '18:00',
  profile_image        TEXT,
  pan_card             VARCHAR(20),
  aadhaar_card         VARCHAR(20),
  cv_url               TEXT,
  profile_completed    BOOLEAN      DEFAULT FALSE,
  doc_verification_status ENUM('unverified','verified') DEFAULT 'unverified',
  is_first_login       BOOLEAN      DEFAULT TRUE,
  sick_allowance       INT          DEFAULT 10,
  casual_allowance     INT          DEFAULT 12,
  earned_allowance     INT          DEFAULT 15,
  fcm_token            TEXT,
  created_at           TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
  updated_at           TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  last_login           TIMESTAMP,
  FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
);
```

### Table: `employee_bank_accounts`
```sql
CREATE TABLE employee_bank_accounts (
  id                    VARCHAR(36)  PRIMARY KEY,
  employee_id           VARCHAR(36)  NOT NULL UNIQUE,
  account_holder_name   VARCHAR(255),
  account_number        VARCHAR(50),
  ifsc_code             VARCHAR(20),
  bank_name             VARCHAR(255),
  account_type          VARCHAR(50),
  created_at            TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
  updated_at            TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
);
```

### Table: `employee_documents`
```sql
CREATE TABLE employee_documents (
  id           VARCHAR(36)  PRIMARY KEY,
  employee_id  VARCHAR(36)  NOT NULL,
  doc_type     VARCHAR(100),   -- 'cv', 'aadhaar', 'pan', 'other'
  file_url     TEXT,
  created_at   TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
);
```

### Table: `projects`
```sql
CREATE TABLE projects (
  id           VARCHAR(36)   PRIMARY KEY,
  name         VARCHAR(255)  NOT NULL,
  description  TEXT,
  company_id   VARCHAR(36)   NOT NULL,
  status       ENUM('active','completed','on_hold') DEFAULT 'active',
  due_date     DATE,
  created_at   TIMESTAMP     DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP     DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
);
```

### Table: `tasks`
```sql
CREATE TABLE tasks (
  id                  VARCHAR(36)   PRIMARY KEY,
  title               VARCHAR(500)  NOT NULL,
  description         TEXT,
  company_id          VARCHAR(36)   NOT NULL,
  assigned_to_id      VARCHAR(36),
  assigned_to_name    VARCHAR(255),
  created_by_id       VARCHAR(36),
  created_by_name     VARCHAR(255),
  project_id          VARCHAR(36),
  project_name        VARCHAR(255),
  task_type           ENUM('company','self') DEFAULT 'company',
  status              ENUM('pending','on_review','accepted','in_progress','completed','rejected') DEFAULT 'pending',
  verification_status ENUM('pending_verification','approved','rejected','not_required') DEFAULT 'not_required',
  priority            ENUM('low','medium','high','critical') DEFAULT 'medium',
  category            VARCHAR(100),
  department          VARCHAR(100),
  estimated_hours     DECIMAL(6,2)  DEFAULT 0,
  hours_worked        DECIMAL(6,2)  DEFAULT 0,
  submitted_hours     DECIMAL(6,2)  DEFAULT 0,
  admin_comment       TEXT,
  deadline            DATE,
  completed_at        TIMESTAMP,
  created_at          TIMESTAMP     DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP     DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (company_id)     REFERENCES companies(id),
  FOREIGN KEY (assigned_to_id) REFERENCES employees(id),
  FOREIGN KEY (project_id)     REFERENCES projects(id)
);
```

### Table: `attendance`
```sql
CREATE TABLE attendance (
  id                   VARCHAR(36)  PRIMARY KEY,
  employee_id          VARCHAR(36)  NOT NULL,
  employee_name        VARCHAR(255),
  company_id           VARCHAR(36)  NOT NULL,
  date                 DATE         NOT NULL,
  status               ENUM('present','half_day','absent','leave','not_assigned') DEFAULT 'absent',
  task_count           INT          DEFAULT 0,
  completed_task_count INT          DEFAULT 0,
  total_hours          DECIMAL(6,2) DEFAULT 0,
  source               VARCHAR(50)  DEFAULT 'task_activity',
  created_at           TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
  updated_at           TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_emp_date (employee_id, date),
  FOREIGN KEY (employee_id) REFERENCES employees(id),
  FOREIGN KEY (company_id)  REFERENCES companies(id)
);
```

### Table: `attendance_task_hours`
```sql
CREATE TABLE attendance_task_hours (
  id            VARCHAR(36)  PRIMARY KEY,
  attendance_id VARCHAR(36)  NOT NULL,
  task_id       VARCHAR(36)  NOT NULL,
  hours         DECIMAL(6,2) DEFAULT 0,
  FOREIGN KEY (attendance_id) REFERENCES attendance(id) ON DELETE CASCADE,
  FOREIGN KEY (task_id)       REFERENCES tasks(id)
);
```

### Table: `leave_requests`
```sql
CREATE TABLE leave_requests (
  id              VARCHAR(36)   PRIMARY KEY,
  employee_id     VARCHAR(36)   NOT NULL,
  employee_name   VARCHAR(255),
  employee_email  VARCHAR(255),
  leave_type      ENUM('sick','casual','earned','unpaid') DEFAULT 'casual',
  start_date      DATE          NOT NULL,
  end_date        DATE          NOT NULL,
  reason          TEXT,
  status          ENUM('pending','approved','rejected') DEFAULT 'pending',
  admin_comment   TEXT,
  created_at      TIMESTAMP     DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP     DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (employee_id) REFERENCES employees(id)
);
```

### Table: `verification_requests`
```sql
CREATE TABLE verification_requests (
  id              VARCHAR(36)  PRIMARY KEY,
  task_id         VARCHAR(36)  NOT NULL,
  task_title      VARCHAR(500),
  employee_id     VARCHAR(36)  NOT NULL,
  employee_name   VARCHAR(255),
  company_id      VARCHAR(36)  NOT NULL,
  hours           DECIMAL(6,2) DEFAULT 0,
  status          ENUM('pending','approved','rejected') DEFAULT 'pending',
  type            ENUM('task_hours','employee_task') DEFAULT 'task_hours',
  admin_comment   TEXT,
  reviewed_at     TIMESTAMP,
  created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (task_id)     REFERENCES tasks(id),
  FOREIGN KEY (employee_id) REFERENCES employees(id),
  FOREIGN KEY (company_id)  REFERENCES companies(id)
);
```

### Table: `notifications`
```sql
CREATE TABLE notifications (
  id          VARCHAR(36)  PRIMARY KEY,
  user_id     VARCHAR(36)  NOT NULL,
  user_role   ENUM('admin','employee') DEFAULT 'employee',
  title       VARCHAR(500),
  body        TEXT,
  type        VARCHAR(100),   -- 'task_assigned', 'leave_approved', etc.
  is_read     BOOLEAN      DEFAULT FALSE,
  created_at  TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_notif_user ON notifications(user_id, is_read);
```

### Table: `audit_logs`
```sql
CREATE TABLE audit_logs (
  id                VARCHAR(36)   PRIMARY KEY,
  action            VARCHAR(255)  NOT NULL,
  performed_by      VARCHAR(36),
  performed_by_name VARCHAR(255),
  target_user_id    VARCHAR(36),
  target_user_name  VARCHAR(255),
  details           TEXT,
  created_at        TIMESTAMP     DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_audit_company ON audit_logs(performed_by);
CREATE INDEX idx_audit_time    ON audit_logs(created_at DESC);
```

### Table: `refresh_tokens`
```sql
CREATE TABLE refresh_tokens (
  id          VARCHAR(36)  PRIMARY KEY,
  user_id     VARCHAR(36)  NOT NULL,
  user_role   ENUM('admin','employee'),
  token_hash  VARCHAR(255) NOT NULL,
  expires_at  TIMESTAMP    NOT NULL,
  created_at  TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
);
```

### Indexes
```sql
-- Employees
CREATE INDEX idx_emp_company   ON employees(company_id);
CREATE INDEX idx_emp_status    ON employees(status);
CREATE INDEX idx_emp_email     ON employees(email);

-- Tasks
CREATE INDEX idx_task_company  ON tasks(company_id);
CREATE INDEX idx_task_assigned ON tasks(assigned_to_id);
CREATE INDEX idx_task_status   ON tasks(status);
CREATE INDEX idx_task_type     ON tasks(task_type, verification_status);

-- Attendance
CREATE INDEX idx_att_emp_date  ON attendance(employee_id, date);
CREATE INDEX idx_att_company   ON attendance(company_id, date);

-- Leave
CREATE INDEX idx_leave_emp     ON leave_requests(employee_id);
CREATE INDEX idx_leave_status  ON leave_requests(status);

-- Verification
CREATE INDEX idx_verif_company ON verification_requests(company_id, status);
CREATE INDEX idx_verif_emp     ON verification_requests(employee_id);
```
