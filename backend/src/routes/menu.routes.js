const { Router } = require('express');
const { getMenu } = require('../controllers/menu.controller');
const validateRequest = require('../middleware/validateRequest');
const { menuQuerySchema } = require('../validators/menu.validator');

const router = Router();

router.get('/', validateRequest(menuQuerySchema, 'query'), getMenu);

module.exports = router;
