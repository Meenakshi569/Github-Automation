import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import * as settingsController from '../controllers/settings.controller.js';

/**
 * User settings routes will be mounted here.
 */
const router = Router();

router.use(authenticate);
router.get('/', settingsController.getSettings);
router.post('/github/disconnect', settingsController.disconnectGitHub);
router.delete('/account', settingsController.deleteAccount);

export default router;
