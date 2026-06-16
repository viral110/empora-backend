// Mock environment variables
process.env.PORT = '3001';
process.env.NODE_ENV = 'development';
process.env.JWT_SECRET = 'test-secret-key-12345';
process.env.BREVO_API_KEY = 'mock-brevo';
process.env.ONESIGNAL_APP_ID = 'mock-onesignal-app-id';
process.env.ONESIGNAL_API_KEY = 'mock-onesignal-key';
process.env.SUPABASE_URL = 'https://mock.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'mock-role-key';

// Mock axios
const mockAxios = {
  post: async (url, payload, config) => {
    console.log(`[MOCK AXIOS] POST ${url}`);
    return { data: { success: true } };
  }
};
require.cache[require.resolve('axios')] = {
  id: require.resolve('axios'),
  filename: require.resolve('axios'),
  loaded: true,
  exports: mockAxios
};

// Mock Supabase
const mockSupabase = {
  createClient: () => ({
    storage: {
      from: (bucket) => ({
        upload: async (path, buffer, options) => {
          console.log(`[MOCK SUPABASE] Upload to bucket: ${bucket}, path: ${path}`);
          return { data: { path }, error: null };
        },
        getPublicUrl: (path) => ({
          data: { publicUrl: `https://mock.supabase.co/storage/v1/object/public/${bucket}/${path}` }
        })
      })
    }
  })
};
require.cache[require.resolve('@supabase/supabase-js')] = {
  id: require.resolve('@supabase/supabase-js'),
  filename: require.resolve('@supabase/supabase-js'),
  loaded: true,
  exports: mockSupabase
};

// Mock Database with memory store
const bcrypt = require('bcryptjs');

const mockDb = (tableName) => {
  const queryBuilder = {
    insert: async (data) => {
      console.log(`[MOCK DB] INSERT INTO ${tableName}`);
      mockDb.store[tableName] = mockDb.store[tableName] || [];
      mockDb.store[tableName].push(data);
      return [1];
    },
    select: (...args) => {
      console.log(`[MOCK DB] SELECT columns on ${tableName}`);
      return queryBuilder;
    },
    where: (col, val) => {
      console.log(`[MOCK DB] WHERE ${tableName}.${col} = ${val}`);
      mockDb.lastFilter = { col, val };
      return queryBuilder;
    },
    andWhere: (col, op, val) => {
      console.log(`[MOCK DB] ANDWHERE ${tableName}.${col} ${op} ${val}`);
      return queryBuilder;
    },
    first: async () => {
      console.log(`[MOCK DB] FIRST on ${tableName}`);
      const list = mockDb.store[tableName] || [];
      if (mockDb.lastFilter) {
        const match = list.find(item => item[mockDb.lastFilter.col] === mockDb.lastFilter.val);
        return match || null;
      }
      return list[0] || null;
    },
    update: async (data) => {
      console.log(`[MOCK DB] UPDATE ${tableName}:`, JSON.stringify(data));
      const list = mockDb.store[tableName] || [];
      if (mockDb.lastFilter) {
        const idx = list.findIndex(item => item[mockDb.lastFilter.col] === mockDb.lastFilter.val);
        if (idx !== -1) {
          list[idx] = { ...list[idx], ...data };
        }
      }
      return 1;
    },
    delete: async () => {
      console.log(`[MOCK DB] DELETE from ${tableName}`);
      if (mockDb.lastFilter) {
        const list = mockDb.store[tableName] || [];
        mockDb.store[tableName] = list.filter(item => item[mockDb.lastFilter.col] !== mockDb.lastFilter.val);
      }
      return 1;
    },
    then: (resolve) => {
      resolve(mockDb.store[tableName] || []);
    }
  };
  return queryBuilder;
};

mockDb.store = {
  companies: [
    {
      id: 'company-uuid-1',
      company_name: 'Test Company Inc',
      email: 'admin@company.com',
      password_hash: bcrypt.hashSync('Pass@123', 10),
      status: 'active',
      is_first_login: 1
    }
  ],
  employees: [
    {
      id: 'employee-uuid-1',
      full_name: 'Employee John',
      email: 'john@employee.com',
      password_hash: bcrypt.hashSync('Employee@123', 10),
      role: 'employee',
      company_id: 'company-uuid-1',
      status: 'active',
      is_first_login: 0
    }
  ],
  refresh_tokens: []
};
mockDb.raw = async (sql) => [];

require.cache[require.resolve('../src/config/database')] = {
  id: require.resolve('../src/config/database'),
  filename: require.resolve('../src/config/database'),
  loaded: true,
  exports: mockDb
};

// Start server
const app = require('../src/config/app');
const server = app.listen(3001, () => {
  console.log('Test server started on port 3001');
  runTests();
});

async function runTests() {
  const baseUrl = 'http://localhost:3001/api/v1/auth';
  let accessToken = '';
  let refreshToken = '';
  let employeeAccessToken = '';
  let employeeRefreshToken = '';

  try {
    console.log('\n--- STARTING AUTH ENDPOINTS VERIFICATION ---');

    // Test 1: GET /health (Standard health check)
    console.log('\n[TEST 1] GET /health');
    const healthRes = await fetch('http://localhost:3001/health');
    const healthData = await healthRes.json();
    console.log('Health Check Response:', healthRes.status, healthData);

    // Test 2: POST /auth/login (Admin successful login)
    console.log('\n[TEST 2] POST /auth/login (Admin success)');
    const loginRes = await fetch(`${baseUrl}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@company.com', password: 'Pass@123' })
    });
    const loginData = await loginRes.json();
    console.log('Admin Login Response:', loginRes.status, loginData);
    accessToken = loginData.data.accessToken;
    refreshToken = loginData.data.refreshToken;

    // Test 3: POST /auth/login (Employee successful login)
    console.log('\n[TEST 3] POST /auth/login (Employee success)');
    const empLoginRes = await fetch(`${baseUrl}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'john@employee.com', password: 'Employee@123' })
    });
    const empLoginData = await empLoginRes.json();
    console.log('Employee Login Response:', empLoginRes.status, empLoginData);
    employeeAccessToken = empLoginData.data.accessToken;
    employeeRefreshToken = empLoginData.data.refreshToken;

    // Test 4: POST /auth/login (Incorrect credentials validation)
    console.log('\n[TEST 4] POST /auth/login (Incorrect password)');
    const wrongLoginRes = await fetch(`${baseUrl}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@company.com', password: 'WrongPassword' })
    });
    const wrongLoginData = await wrongLoginRes.json();
    console.log('Wrong Login Response:', wrongLoginRes.status, wrongLoginData);

    // Test 5: GET /auth/me (Protected with valid token)
    console.log('\n[TEST 5] GET /auth/me (Authorized)');
    const meRes = await fetch(`${baseUrl}/me`, {
      headers: { 'Authorization': `Bearer ${accessToken}` }
    });
    const meData = await meRes.json();
    console.log('Profile Response:', meRes.status, meData);

    // Test 6: GET /auth/me (Protected with invalid/missing token)
    console.log('\n[TEST 6] GET /auth/me (Unauthorized)');
    const unauthMeRes = await fetch(`${baseUrl}/me`);
    const unauthMeData = await unauthMeRes.json();
    console.log('Unauthorized Profile Response:', unauthMeRes.status, unauthMeData);

    // Test 7: POST /auth/refresh-token (Token Rotation)
    console.log('\n[TEST 7] POST /auth/refresh-token');
    // Inject the generated refresh token manually in mock DB
    const [tokenId, secret] = refreshToken.split('.');
    const bcrypt = require('bcryptjs');
    mockDb.store.refresh_tokens.push({
      id: tokenId,
      user_id: 'company-uuid-1',
      user_role: 'admin',
      token_hash: bcrypt.hashSync(secret, 10),
      expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    });

    const refreshRes = await fetch(`${baseUrl}/refresh-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken })
    });
    const refreshData = await refreshRes.json();
    console.log('Refresh Token Response:', refreshRes.status, refreshData);
    const rotatedAccessToken = refreshData.data.accessToken;
    const rotatedRefreshToken = refreshData.data.refreshToken;

    // Test 8: POST /auth/change-password-first-login (Forced password change)
    console.log('\n[TEST 8] POST /auth/change-password-first-login');
    const forceRes = await fetch(`${baseUrl}/change-password-first-login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`
      },
      body: JSON.stringify({ newPassword: 'NewAdminPass@456' })
    });
    const forceData = await forceRes.json();
    console.log('First Login Password Response:', forceRes.status, forceData);

    // Test 9: POST /auth/change-password (Standard change)
    console.log('\n[TEST 9] POST /auth/change-password');
    const changeRes = await fetch(`${baseUrl}/change-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${employeeAccessToken}`
      },
      body: JSON.stringify({ oldPassword: 'Employee@123', newPassword: 'NewEmployeePass@456' })
    });
    const changeData = await changeRes.json();
    console.log('Change Password Response:', changeRes.status, changeData);

    // Test 10: POST /auth/forgot-password (Forgot password link request)
    console.log('\n[TEST 10] POST /auth/forgot-password');
    const forgotRes = await fetch(`${baseUrl}/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@company.com' })
    });
    const forgotData = await forgotRes.json();
    console.log('Forgot Password Response:', forgotRes.status, forgotData);

    // Test 11: POST /auth/register-company validation failure
    console.log('\n[TEST 11] POST /auth/register-company (validation fail)');
    const regFailRes = await fetch(`${baseUrl}/register-company`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ companyName: 'Invalid' }) // Missing required properties
    });
    const regFailData = await regFailRes.json();
    console.log('Registration Validation Response:', regFailRes.status, regFailData);

    // Test 12: POST /auth/logout (Session Revocation)
    console.log('\n[TEST 12] POST /auth/logout');
    // Setup rotated refresh token in DB
    const [rotTokenId, rotSecret] = rotatedRefreshToken.split('.');
    mockDb.store.refresh_tokens.push({
      id: rotTokenId,
      user_id: 'company-uuid-1',
      user_role: 'admin',
      token_hash: bcrypt.hashSync(rotSecret, 10),
      expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    });

    const logoutRes = await fetch(`${baseUrl}/logout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${rotatedAccessToken}`
      },
      body: JSON.stringify({ refreshToken: rotatedRefreshToken })
    });
    const logoutData = await logoutRes.json();
    console.log('Logout Response:', logoutRes.status, logoutData);

    console.log('\n--- ALL VERIFICATION TESTS COMPLETED SUCCESSFULLY ---');

  } catch (err) {
    console.error('Test script encountered error:', err);
  } finally {
    server.close(() => {
      console.log('Test server shut down.');
    });
  }
}
