// Assign dummy environment variables for testing Axios payloads
process.env.BREVO_API_KEY = 'xkeysib-mock-key';
process.env.ONESIGNAL_APP_ID = 'mock-app-id';
process.env.ONESIGNAL_API_KEY = 'mock-api-key';

// Mock axios module in require cache before requiring services
const mockAxios = {
  post: async (url, payload, config) => {
    console.log(`[MOCK AXIOS POST] URL: ${url}`);
    console.log('Payload:', JSON.stringify(payload, null, 2));
    console.log('Headers:', JSON.stringify(config?.headers, null, 2));
    return { data: { success: true, message: 'Mocked response' } };
  }
};
require.cache[require.resolve('axios')] = {
  id: require.resolve('axios'),
  filename: require.resolve('axios'),
  loaded: true,
  exports: mockAxios
};

// Mock @supabase/supabase-js module in require cache
const mockSupabase = {
  createClient: () => {
    return {
      storage: {
        from: (bucket) => ({
          upload: async (path, buffer, options) => {
            console.log(`[MOCK SUPABASE UPLOAD] Bucket: ${bucket}, Path: ${path}`);
            return { data: { path }, error: null };
          },
          getPublicUrl: (path) => {
            console.log(`[MOCK SUPABASE GET PUBLIC URL] Path: ${path}`);
            return { data: { publicUrl: `https://mock-supabase.co/storage/v1/object/public/${bucket}/${path}` } };
          },
          remove: async (paths) => {
            console.log(`[MOCK SUPABASE REMOVE] Paths:`, paths);
            return { data: paths, error: null };
          }
        })
      }
    };
  }
};
require.cache[require.resolve('@supabase/supabase-js')] = {
  id: require.resolve('@supabase/supabase-js'),
  filename: require.resolve('@supabase/supabase-js'),
  loaded: true,
  exports: mockSupabase
};

// Mock database connection in require cache
const mockDb = (tableName) => {
  const queryBuilder = {
    insert: async (data) => {
      console.log(`[MOCK DB INSERT] Table: ${tableName}, Data:`, data);
      mockDb.store[tableName] = mockDb.store[tableName] || [];
      mockDb.store[tableName].push(data);
      return [1];
    },
    select: () => queryBuilder,
    where: (col, val) => {
      console.log(`[MOCK DB WHERE] Table: ${tableName}, col: ${col}, val: ${val}`);
      return queryBuilder;
    },
    andWhere: (col, op, val) => {
      console.log(`[MOCK DB ANDWHERE] Table: ${tableName}, col: ${col}, op: ${op}, val: ${val}`);
      return queryBuilder;
    },
    first: async () => {
      console.log(`[MOCK DB FIRST] Table: ${tableName}`);
      const list = mockDb.store[tableName] || [];
      return list[0] || null;
    },
    delete: async () => {
      console.log(`[MOCK DB DELETE] Table: ${tableName}`);
      return 1;
    },
    then: (resolve) => {
      const list = mockDb.store[tableName] || [];
      resolve(list);
    }
  };
  return queryBuilder;
};
mockDb.store = {};
mockDb.raw = async (sql) => {
  console.log(`[MOCK DB RAW] ${sql}`);
  return [];
};

require.cache[require.resolve('../src/config/database')] = {
  id: require.resolve('../src/config/database'),
  filename: require.resolve('../src/config/database'),
  loaded: true,
  exports: mockDb
};

// Import services to test
const tokenService = require('../src/services/tokenService');
const emailService = require('../src/services/emailService');
const pushService = require('../src/services/pushService');
const storageService = require('../src/services/storageService');
const employeeIdService = require('../src/services/employeeIdService');

async function runTests() {
  console.log('--- STARTING SERVICES TEST RUN ---');

  // Test 1: tokenService
  console.log('\n[TEST 1: tokenService]');
  const payload = { userId: 'usr-123', role: 'employee', companyId: 'comp-999' };
  const accessToken = tokenService.generateAccessToken(payload);
  console.log('Generated Access Token:', accessToken);
  
  const decoded = tokenService.verifyAccessToken(accessToken);
  console.log('Verified Access Token Payload:', decoded);

  const refreshToken = await tokenService.generateRefreshToken('usr-123', 'employee');
  console.log('Generated Refresh Token:', refreshToken);

  // Set up store manually to verify bcrypt mapping
  const [tokenId, secret] = refreshToken.split('.');
  const mockBcrypt = require('bcryptjs');
  const tokenHash = await mockBcrypt.hash(secret, 10);
  mockDb.store['refresh_tokens'] = [{
    id: tokenId,
    user_id: 'usr-123',
    user_role: 'employee',
    token_hash: tokenHash,
    expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
  }];

  const verifiedRefresh = await tokenService.verifyRefreshToken(refreshToken);
  console.log('Verified Refresh Token Result:', verifiedRefresh);

  const revoked = await tokenService.revokeRefreshToken(refreshToken);
  console.log('Revoked Refresh Token Result:', revoked);

  // Test 2: emailService
  console.log('\n[TEST 2: emailService]');
  await emailService.sendCredentialsEmail('test@empora.com', 'Test User', 'TempPass123!');
  await emailService.sendPasswordResetEmail('test@empora.com', 'https://empora.com/reset?token=xyz');

  // Test 3: pushService
  console.log('\n[TEST 3: pushService]');
  const pushRes = await pushService.sendPushNotification({
    playerIds: ['player-uuid-1', 'player-uuid-2'],
    title: 'Test Notification',
    body: 'Hello World!',
    data: { taskId: 'task-1' }
  });
  console.log('Push Service Result:', pushRes);

  // Test 4: storageService
  console.log('\n[TEST 4: storageService]');
  const uploadUrl = await storageService.uploadFile(
    'employee-cvs',
    'resumes/test_cv.pdf',
    Buffer.from('PDF Content Dummy'),
    'application/pdf'
  );
  console.log('Uploaded File URL:', uploadUrl);

  const deleteRes = await storageService.deleteFile('employee-cvs', 'resumes/test_cv.pdf');
  console.log('Deleted File Result:', deleteRes);

  // Test 5: employeeIdService
  console.log('\n[TEST 5: employeeIdService]');
  // Mock DB search result to simulate existing employee list
  mockDb.store['employees'] = [
    { employee_id: 'EMP-2026-001' },
    { employee_id: 'EMP-2026-005' },
    { employee_id: 'EMP-2026-002' }
  ];
  const nextId = await employeeIdService.generateEmployeeId('comp-111');
  console.log('Next Employee ID (should be EMP-2026-006):', nextId);

  console.log('\n--- ALL TESTS COMPLETED SUCCESSFULLY ---');
}

runTests().catch(err => {
  console.error('Test run failed with error:', err);
  process.exit(1);
});
