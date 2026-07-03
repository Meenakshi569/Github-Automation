import { Router } from 'express';
import healthRoutes from './health.routes.js';
import authRoutes from './auth.routes.js';
import repositoryRoutes from './repository.routes.js';
import ruleRoutes from './rule.routes.js';
import eventRoutes from './event.routes.js';
import executionRoutes from './execution.routes.js';
import dashboardRoutes from './dashboard.routes.js';
import settingsRoutes from './settings.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/repositories', repositoryRoutes);
router.use('/rules', ruleRoutes);
router.use('/events', eventRoutes);
router.use('/executions', executionRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/settings', settingsRoutes);

export default router;
