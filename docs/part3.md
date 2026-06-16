# Empora – Firebase → Node.js Migration Plan
## Part 3: Middleware, Node.js Structure, Migration Strategy & Effort Estimation

---

## 1. Middleware & Authentication Design

### JWT Token Strategy
- **Access Token:** Short-lived (15 min), signed with `JWT_SECRET`
- **Refresh Token:** Long-lived (30 days), stored hashed in `refresh_tokens` table
- **Payload:** `{ userId, role, companyId, iat, exp }`

### Middleware Stack (Express.js)
```
Request → helmet() → cors() → morgan() → express.json()
        → rateLimiter
        → authenticateJWT      ← verifies Bearer token
        → requireRole(roles[]) ← RBAC guard
        → validate(schema)     ← Joi/Zod input validation
        → Controller
        → errorHandler         ← global error handler
```

### `authenticateJWT` Middleware
```js
// middleware/auth.js
const authenticateJWT = async (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'No token provided' });
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded; // { userId, role, companyId }
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
};
```

### `requireRole` Middleware
```js
// middleware/role.js
const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ error: 'Insufficient permissions' });
  }
  next();
};
// Usage: router.get('/employees', authenticateJWT, requireRole('admin'), handler)
```

### `requireSameCompany` Middleware
```js
// Ensures employee can only access their own company's data
const requireSameCompany = async (req, res, next) => {
  const resourceCompanyId = /* lookup from DB */ ;
  if (req.user.role === 'employee' && req.user.companyId !== resourceCompanyId) {
    return res.status(403).json({ error: 'Access denied' });
  }
  next();
};
```

### Role Permission Matrix
| Endpoint Category | admin | employee |
|---|---|---|
| Register Company | Public | – |
| Create Employee | ✅ | ❌ |
| View Own Profile | ✅ | ✅ (own only) |
| View All Employees | ✅ | ❌ |
| Create Company Task | ✅ | ❌ |
| Create Self Task | ❌ | ✅ |
| Verify Task/Hours | ✅ | ❌ |
| Submit Attendance | ❌ | ✅ |
| Approve Leave | ✅ | ❌ |
| Submit Leave | ❌ | ✅ |
| View Audit Logs | ✅ | ❌ |
| View Reports | ✅ | ❌ |

---

## 2. Node.js Project Structure

```
empora-api/
├── src/
│   ├── config/
│   │   ├── database.js       # MySQL/PostgreSQL connection pool (Knex.js or Sequelize)
│   │   ├── supabase.js       # Supabase Storage client
│   │   └── app.js            # Express app setup
│   │
│   ├── middleware/
│   │   ├── auth.js           # JWT verify
│   │   ├── role.js           # RBAC guards
│   │   ├── validate.js       # Joi/Zod request validation
│   │   ├── upload.js         # Multer config
│   │   ├── rateLimiter.js    # express-rate-limit
│   │   └── errorHandler.js   # Global error handler
│   │
│   ├── modules/
│   │   ├── auth/
│   │   │   ├── auth.routes.js
│   │   │   ├── auth.controller.js
│   │   │   ├── auth.service.js
│   │   │   └── auth.validation.js
│   │   ├── company/
│   │   ├── employees/
│   │   ├── tasks/
│   │   ├── attendance/
│   │   ├── leaves/
│   │   ├── projects/
│   │   ├── notifications/
│   │   ├── verifications/
│   │   ├── auditLogs/
│   │   ├── uploads/
│   │   └── reports/
│   │
│   ├── services/
│   │   ├── emailService.js      # Brevo transactional emails
│   │   ├── pushService.js       # OneSignal push notifications
│   │   ├── storageService.js    # Supabase Storage uploads
│   │   ├── tokenService.js      # JWT generation & refresh
│   │   └── employeeIdService.js # Auto-generate EMP-YYYY-NNN IDs
│   │
│   ├── utils/
│   │   ├── response.js       # Standardized response helpers
│   │   ├── pagination.js
│   │   └── validators.js     # Custom validators (PAN, IFSC, Aadhaar)
│   │
│   └── index.js              # Entry point
│
├── migrations/               # Knex migrations / SQL files
├── seeds/                    # Seed data
├── tests/                    # Jest unit + integration tests
├── .env.example
├── package.json
└── Dockerfile
```

### Key NPM Packages
```json
{
  "dependencies": {
    "express": "^4.18",
    "knex": "^3.1",          // SQL query builder (supports MySQL + PostgreSQL)
    "mysql2": "^3.6",        // or "pg" for PostgreSQL
    "bcryptjs": "^2.4",
    "jsonwebtoken": "^9.0",
    "joi": "^17.9",
    "multer": "^1.4",
    "@supabase/supabase-js": "^2.0",
    "axios": "^1.5",         // For OneSignal + Brevo REST calls
    "helmet": "^7.0",
    "cors": "^2.8",
    "morgan": "^1.10",
    "express-rate-limit": "^6.0",
    "uuid": "^9.0",
    "winston": "^3.11",
    "dotenv": "^16.0"
  }
}
```

---

## 3. Third-Party Service Migration

### OneSignal (Push + Email Notifications)
- **Current:** Flutter SDK calls OneSignal REST directly from the app.
- **Target:** Node.js backend calls OneSignal REST API. Flutter updates FCM token via `/employees/:id/fcm-token`.

```js
// services/pushService.js
const sendPushNotification = async ({ playerIds, title, body, data }) => {
  await axios.post('https://onesignal.com/api/v1/notifications', {
    app_id: process.env.ONESIGNAL_APP_ID,
    include_player_ids: playerIds,
    headings: { en: title },
    contents: { en: body },
    data
  }, { headers: { Authorization: `key ${process.env.ONESIGNAL_API_KEY}` } });
};
```

### Brevo (Transactional Email)
- **Current:** Called directly from Flutter app (API key exposed in client).
- **Target:** Called server-side from Node.js (secure, key stays on server).

```js
// services/emailService.js
const sendEmail = async ({ to, subject, htmlContent }) => {
  await axios.post('https://api.brevo.com/v3/smtp/email', {
    sender: { name: 'Empora', email: process.env.BREVO_SENDER_EMAIL },
    to: [{ email: to }],
    subject, htmlContent
  }, { headers: { 'api-key': process.env.BREVO_API_KEY } });
};
```

### Supabase Storage
- **Current:** Uploaded from Flutter app (anon key exposed in client).
- **Target:** Node.js receives file via Multer, uploads to Supabase using service-role key.

```js
// services/storageService.js
const { createClient } = require('@supabase/supabase-js');
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY  // Secure service-role key
);
const uploadFile = async (path, buffer, mimeType) => {
  const { data, error } = await supabase.storage
    .from('employee-cvs').upload(path, buffer, { contentType: mimeType, upsert: true });
  return supabase.storage.from('employee-cvs').getPublicUrl(path).data.publicUrl;
};
```

---

## 4. Phased Migration Strategy

### Phase 1: Foundation (Week 1–2)
- [ ] Setup Node.js project, database, and migrations
- [ ] Implement JWT auth endpoints (`/auth/login`, `/auth/me`, `/auth/change-password`)
- [ ] Port `AuthRepository` → `auth.service.js`
- [ ] Unit-test auth flow
- **Flutter changes:** Update `AuthRepository` to call Node.js API; keep Firebase Auth as fallback

### Phase 2: Core Data (Week 3–4)
- [ ] Implement company + employee CRUD APIs
- [ ] Port `UserRepository` → `employees.service.js`
- [ ] Port `CompanyRepository` → `company.service.js`
- [ ] Implement `/uploads` for profile images and CV
- **Flutter changes:** Replace Firestore calls in `UserRepository` with `Dio` HTTP calls

### Phase 3: Task & Project Management (Week 5–6)
- [ ] Implement tasks API (CRUD, status updates, verification)
- [ ] Implement projects API
- [ ] Port `TaskRepository` and `ProjectRepository`
- **Flutter changes:** Replace stream listeners with polling or SSE

### Phase 4: Attendance & Leave (Week 7–8)
- [ ] Implement attendance submit + history API
- [ ] Implement verification requests API
- [ ] Implement leave management API
- [ ] Port attendance calculation logic from `TaskRepository.calculateAttendanceForEmployee`
- **Flutter changes:** Replace `watchAttendanceHistory` streams with REST + local refresh

### Phase 5: Notifications & Audit (Week 9)
- [ ] Implement notifications API
- [ ] Implement audit logs API
- [ ] Move OneSignal + Brevo calls to Node.js backend
- **Flutter changes:** Remove API keys from Flutter; fetch notifications from `/notifications`

### Phase 6: Reports & Cleanup (Week 10)
- [ ] Implement reports and CSV export API
- [ ] Complete security audit (remove all Firebase packages from Flutter)
- [ ] Load testing + production hardening
- **Flutter changes:** Replace `firebase_core`, `cloud_firestore`, `firebase_auth`, `firebase_storage`, `cloud_functions` with pure HTTP calls

### Real-Time Streams → Polling Strategy
Firestore real-time streams (`watchXxx()`) have no direct REST equivalent. Replace with:
| Current | Replacement |
|---|---|
| `watchTasksForEmployee` | Polling every 30s OR WebSocket |
| `watchAttendanceHistory` | Pull-to-refresh |
| `watchNotifications` | Polling every 60s |
| `watchVerificationRequests` | Polling every 60s |

> Optional: Use **Server-Sent Events (SSE)** on Node.js for real-time notification delivery without WebSocket complexity.

---

## 5. Environment Variables (`.env`)

```env
# Server
PORT=3000
NODE_ENV=production

# Database
DB_CLIENT=mysql2
DB_HOST=localhost
DB_PORT=3306
DB_USER=empora_user
DB_PASSWORD=SecurePassword
DB_NAME=empora_db

# JWT
JWT_SECRET=your-very-long-secret-key
JWT_ACCESS_EXPIRES=15m
JWT_REFRESH_EXPIRES=30d

# Supabase
SUPABASE_URL=https://iokagfwbaudszcqilunf.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key   # NOT anon key
SUPABASE_BUCKET=employee-cvs

# OneSignal
ONESIGNAL_APP_ID=bff15305-e360-4a58-ad16-f2dc4841a511
ONESIGNAL_API_KEY=os_v2_app_...

# Brevo
BREVO_API_KEY=xkeysib-...
BREVO_SENDER_EMAIL=noreply@empora.com
BREVO_SENDER_NAME=Empora Team
```

---

## 6. Security Hardening

| Risk | Current (Firebase) | Target (Node.js) |
|---|---|---|
| API keys in client | Brevo & OneSignal keys in Flutter source | Keys moved to server `.env` |
| Supabase anon key exposed | `supabaseAnonKey` in `AppConstants` | Service-role key on server only |
| No rate limiting | Firebase handles it | `express-rate-limit` on all auth routes |
| CORS | Handled by Firebase | Explicit CORS config on Express |
| Input validation | Client-side only | Joi/Zod validation on all routes |
| Password storage | Firebase Auth handles | bcryptjs (cost factor 12) |
| Audit trail | Firestore | Structured `audit_logs` table |

---

## 7. Development Effort Estimation

| Module | Endpoints | Estimated Days |
|---|---|---|
| Auth (login, register, password) | 9 | 3 |
| Company / Admin profile | 6 | 2 |
| Employee CRUD + profile | 14 | 4 |
| Task Management | 12 | 4 |
| Attendance + Verification | 10 | 5 |
| Leave Management | 6 | 2 |
| Project Management | 6 | 2 |
| Notifications | 5 | 2 |
| File Uploads | 5 | 2 |
| Audit Logs | 3 | 1 |
| Reports & CSV Export | 6 | 3 |
| DB Design + Migrations | – | 3 |
| Middleware + Auth + Security | – | 3 |
| Flutter HTTP migration | – | 8 |
| Testing + Bug fixes | – | 5 |
| **Total** | **82** | **~49 days** |

> Estimate assumes 1 senior full-stack developer. Parallel work (2 devs) → ~25 days.

---

## 8. Module Dependency Map

```
Auth ──────────────────┐
Company ───────────────┤
Employees ─────────────┼─── Notifications
Projects ──────────────┤         │
Tasks ─────────────────┤◄────────┘
  │                    │
  ├── Verification ─────┤
  └── Attendance ────────┤
                         │
Leave ─────────────────── Audit Logs
Uploads ────────────── (used by Employees + Company)
Reports ────────────── (reads from all modules)
```

---

## 9. Flutter App Changes Summary

### Packages to Remove
```yaml
# Remove from pubspec.yaml:
firebase_core:
firebase_auth:
cloud_firestore:
firebase_storage:
cloud_functions:
```

### New Packages to Add
```yaml
# Add to pubspec.yaml:
dio: ^5.7.0              # Already present ✅
flutter_secure_storage: ^9.0.0   # For storing JWT tokens
```

### Repository Pattern Migration
Each `XxxRepository` class in Flutter needs to:
1. Replace `FirebaseFirestore` instance with `Dio` HTTP client
2. Replace `Stream<>` (Firestore real-time) with `Future<>` + polling
3. Pass `Authorization: Bearer <token>` header on every request
4. Handle `401` responses globally → trigger re-login or token refresh

### Interceptor for JWT Auto-Refresh
```dart
// core/network/auth_interceptor.dart
class AuthInterceptor extends Interceptor {
  @override
  void onError(DioException err, ErrorInterceptorHandler handler) async {
    if (err.response?.statusCode == 401) {
      // Call /auth/refresh-token → update stored token → retry
    }
    super.onError(err, handler);
  }
}
```
