import { Router } from 'express';
import { rawJsonBody } from '../middleware/rawBody.js';
import { webhookRateLimiter } from '../middleware/rateLimiter.js';
import * as webhookController from '../controllers/webhook.controller.js';

const router = Router();

router.post(
  '/github',
  webhookRateLimiter,
  rawJsonBody,
  webhookController.handleGitHubWebhook
);

export default router;
