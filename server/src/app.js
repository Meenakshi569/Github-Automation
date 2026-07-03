import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import passport from 'passport';
import env from './config/index.js';
import { createSessionMiddleware } from './config/session.js';
import { configurePassport } from './services/github/github.oauth.js';
import routes from './routes/index.js';
import webhookRoutes from './routes/webhook.routes.js';
import { apiRateLimiter } from './middleware/rateLimiter.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';

configurePassport();

const app = express();

app.set('trust proxy', 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

app.use(
  cors({
    origin: env.FRONTEND_URL,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

app.use('/api/webhooks', webhookRoutes);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

app.use(createSessionMiddleware());
app.use(passport.initialize());
app.use(passport.session());

app.use('/api', apiRateLimiter, routes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
