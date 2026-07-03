import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import * as eventController from '../controllers/event.controller.js';

const router = Router();

router.use(authenticate);

router.get('/', eventController.listEvents);
router.get('/:id', eventController.getEvent);

export default router;
