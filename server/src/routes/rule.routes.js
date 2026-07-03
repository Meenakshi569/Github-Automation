import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import { validate } from '../middleware/validate.js';
import * as ruleController from '../controllers/rule.controller.js';

const router = Router();

router.use(authenticate);

router.get('/', ruleController.listRules);
router.post('/', ruleController.ruleValidation, validate, ruleController.createRule);
router.get('/:id', ruleController.ruleIdValidation, validate, ruleController.getRule);
router.patch('/:id', ruleController.ruleIdValidation, ruleController.ruleValidation, validate, ruleController.updateRule);
router.delete('/:id', ruleController.ruleIdValidation, validate, ruleController.deleteRule);

export default router;
