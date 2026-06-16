require('dotenv').config();
const app = require('./config/app');
const db = require('./config/database');

const PORT = process.env.PORT || 3000;

// Test DB connectivity on startup
db.raw('SELECT 1')
  .then(() => {
    console.log('Database connection established successfully.');
  })
  .catch((err) => {
    console.error('Database connection test failed. Please verify configuration.', err.message);
  });

app.listen(PORT, () => {
  console.log(`Empora API Server is listening on port ${PORT} in ${process.env.NODE_ENV || 'development'} mode.`);
});
