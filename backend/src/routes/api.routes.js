const { Router } = require('express');
const authRoutes = require('./auth.routes');
const agentRoutes = require('../agent/agent.routes');
const cartRoutes = require('./cart.routes');
const evalRoutes = require('./eval.routes');
const healthRoutes = require('./health.routes');
const menuRoutes = require('./menu.routes');
const orderRoutes = require('./orders.routes');
const restaurantRoutes = require('./restaurants.routes');

const router = Router();

router.use('/auth', authRoutes);
router.use('/agent', agentRoutes);
router.use('/cart', cartRoutes);
router.use('/eval', evalRoutes);
router.use('/health', healthRoutes);
router.use('/menu', menuRoutes);
router.use('/orders', orderRoutes);
router.use('/restaurants', restaurantRoutes);

module.exports = router;
