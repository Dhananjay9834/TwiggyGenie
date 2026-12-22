const asyncHandler = require('../utils/asyncHandler');
const menuService = require('../services/menu.service');

const getMenu = asyncHandler(async (req, res) => {
  const { items, total, categories, cities } = menuService.getMenu(
    res.locals.validatedRequest,
  );

  return res.status(200).json({
    success: true,
    data: items,
    meta: {
      total,
      categories,
      cities,
    },
  });
});

module.exports = { getMenu };
