import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import apiRouter from './routes/api.js';
import { errorHandler } from './middleware/errorHandler.js';
import { UPLOADS_ROOT, PUBLIC_UPLOAD_DIR } from './middleware/upload.js';
import { successResponse, errorResponse } from './utils/apiResponse.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);

// Security Headers
app.use(
  helmet({
    crossOriginResourcePolicy: false,
  })
);

// CORS allowlist configuration
const normalizeOrigin = (value) => String(value || '').trim().replace(/\/+$/, '');
const envOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map(normalizeOrigin)
  .filter(Boolean);
const vercelOrigins = [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL]
  .filter(Boolean)
  .map((host) => normalizeOrigin(host.startsWith('http') ? host : `https://${host}`));
const allowedOrigins = [
  ...envOrigins,
  ...vercelOrigins,
  'http://localhost:5173',
  'http://localhost:3000',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:3000',
];
const SEVA_SETU_VERCEL_ORIGIN_RE = /^https:\/\/seva-?setu(?:-[a-z0-9-]+)*\.vercel\.app$/i;

app.use(
  cors({
    origin: (origin, callback) => {
      const normalizedOrigin = normalizeOrigin(origin);
      // Allow requests with no origin (like mobile apps, curl, or server-to-server)
      if (!normalizedOrigin || allowedOrigins.includes(normalizedOrigin)) {
        return callback(null, true);
      }
      // Allow SevaSetu Vercel production and preview deployments (e.g. when backend runs on Render)
      if (SEVA_SETU_VERCEL_ORIGIN_RE.test(normalizedOrigin)) {
        return callback(null, true);
      }
      // Allow Vercel deployment and preview domains when running on Vercel
      if (process.env.VERCEL && /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(normalizedOrigin)) {
        return callback(null, true);
      }
      return callback(new Error('CORS policy: Not allowed by Access-Control-Allow-Origin'));
    },
    credentials: true,
    optionsSuccessStatus: 204,
  })
);

// Cookie Parser
app.use(cookieParser(process.env.COOKIE_SECRET || 'sevasetu_cookie_secret_2026'));

// Logger
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
}

// Body parsers with safe limits
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// NoSQL Injection sanitizer middleware (strips keys starting with '$')
const sanitizeNoSQL = (obj) => {
  if (!obj || typeof obj !== 'object') return;
  for (const key of Object.keys(obj)) {
    if (key.startsWith('$')) {
      delete obj[key];
    } else if (typeof obj[key] === 'object') {
      sanitizeNoSQL(obj[key]);
    }
  }
};

app.use((req, res, next) => {
  if (req.body) sanitizeNoSQL(req.body);
  if (req.query) sanitizeNoSQL(req.query);
  if (req.params) sanitizeNoSQL(req.params);
  next();
});

// Public static file serving (private KYC files live in /uploads/private and require authenticated access)
app.use('/uploads/public', express.static(PUBLIC_UPLOAD_DIR));
app.use('/uploads', (req, res, next) => {
  if (req.path.startsWith('/private')) {
    return errorResponse(res, 'Private documents require authenticated access', 403);
  }
  return express.static(UPLOADS_ROOT)(req, res, next);
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  const dbState = mongoose.connection.readyState;
  const dbStatusMap = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };

  return successResponse(res, 'SevaSetu API is healthy and operational', {
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development',
    database: {
      engine: 'MongoDB / Mongoose',
      status: dbStatusMap[dbState] || 'unknown',
      connected: dbState === 1,
    },
  });
});

// REST API V1 routes
app.use('/api/v1', apiRouter);

// 404 Route Handler
app.use((req, res) => {
  return errorResponse(res, `Route ${req.method} ${req.originalUrl} not found`, 404);
});

// Centralized Error Handling Middleware
app.use(errorHandler);

export default app;
