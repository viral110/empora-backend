const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const { generalLimiter } = require('../middleware/rateLimiter');
const errorHandler = require('../middleware/errorHandler');
const { success } = require('../utils/response');

const authRoutes = require('../modules/auth/auth.routes');

const app = express();

// 1. helmet
app.use(helmet());

// 2. cors
app.use(cors());

// 3. morgan
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// 4. express.json
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 5. rateLimiter
app.use(generalLimiter);

// 6. routes
app.get('/health', (req, res) => {
  res.status(200).json(success({ status: 'UP' }, 'Health check successful'));
});

app.use('/api/v1/auth', authRoutes);

// Handle 404 Route Not Found
app.use((req, res, next) => {
  const err = new Error(`Route ${req.method} ${req.originalUrl} not found`);
  err.status = 404;
  next(err);
});

// 7. errorHandler
app.use(errorHandler);

module.exports = app;
