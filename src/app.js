import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import authRoutes from './routes/auth.routes.js';
import healthRoutes from './routes/health.routes.js';
import { errorHandler, notFoundHandler } from './middlewares/error.middleware.js';

const app = express();

const corsOrigins =
  env.corsOrigin === '*'
    ? '*'
    : env.corsOrigin
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean);

// Security & HTTP middleware
app.use(helmet());
app.use(
  cors({
    origin: corsOrigins,
    credentials: env.corsOrigin !== '*',
  })
);
app.use(morgan(env.nodeEnv === 'development' ? 'dev' : 'combined'));
app.use(express.json({ limit: '16kb' }));
app.use(express.urlencoded({ extended: true, limit: '16kb' }));

// Routes
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);

// Error handling
app.use(notFoundHandler);
app.use(errorHandler);

export default app;