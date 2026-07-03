import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import { validate } from '../middleware/validate.js';
import * as repositoryController from '../controllers/repository.controller.js';

const router = Router();

router.use(authenticate);

router.get('/', repositoryController.listGitHubRepositories);
router.get('/connected', repositoryController.listConnectedRepositories);
router.post(
  '/connect',
  repositoryController.connectValidation,
  validate,
  repositoryController.connectRepository
);
router.delete(
  '/:id',
  repositoryController.disconnectValidation,
  validate,
  repositoryController.disconnectRepository
);
router.post(
  '/:id/webhook',
  repositoryController.configureWebhookValidation,
  validate,
  repositoryController.configureWebhook
);

export default router;
