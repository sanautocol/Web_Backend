import express from 'express';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import mongoose from 'mongoose';
import path from 'path';
import authRoutes from './routes/auth.routes.js';
import adminRoutes from './routes/admin.routes.js';
import activityRoutes from './routes/activities.routes.js';
import outcomeRoutes from './routes/outcomes.routes.js';
import planRoutes from './routes/plans.routes.js';
import sheetRoutes from './routes/sheets.routes.js';
import rateLimit from 'express-rate-limit';
import { publicShare } from './controllers/activities.controller.js';
import { errorHandler } from './middleware/error.js';
import { CLIENT_DIST, UPLOAD_DIR } from './config/env.js';
export const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:', 'blob:'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
  }),
  compression(),
  morgan('tiny'),
  express.json({ limit: '200kb' }),
);
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d', index: false }));
app.get('/health', (req, res) =>
  res
    .status(mongoose.connection.readyState === 1 ? 200 : 503)
    .json({ ok: mongoose.connection.readyState === 1 }),
);
app.get('/s/:token', rateLimit({ windowMs: 60e3, limit: 40, standardHeaders: true }), publicShare);
app.use('/api', authRoutes, adminRoutes, activityRoutes, outcomeRoutes, planRoutes, sheetRoutes);
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));
if (CLIENT_DIST) {
  app.use(express.static(CLIENT_DIST, { maxAge: '1h', index: false }));
  app.get('/{*splat}', (req, res) => res.sendFile(path.join(CLIENT_DIST, 'index.html')));
} else console.warn('Frontend build not found. Run "npm run build" in the frontend folder.');
app.use(errorHandler);
