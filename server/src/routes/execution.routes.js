import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import * as executionController from '../controllers/execution.controller.js';

const router = Router();

router.use(authenticate);

router.get('/', executionController.listExecutions);
router.get('/:id', executionController.getExecution);

export default router;
