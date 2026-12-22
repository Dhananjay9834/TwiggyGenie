const { Router } = require('express');
const authRoutes = require('./auth.routes');
const cartRoutes = require('./cart.routes');
const evalRoutes = require('./eval.routes');
const healthRoutes = require('./health.routes');
const menuRoutes = require('./menu.routes');
const restaurantRoutes = require('./restaurants.routes');

const router = Router();

router.use('/auth', authRoutes);
router.use('/cart', cartRoutes);
router.use('/eval', evalRoutes);
router.use('/health', healthRoutes);
router.use('/menu', menuRoutes);
router.use('/restaurants', restaurantRoutes);

module.exports = router;
