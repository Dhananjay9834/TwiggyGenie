const { getCatalogSummary } = require('../src/services/menu.service');

const summary = getCatalogSummary();

console.info(
  `Catalog is valid: ${summary.restaurants} restaurants, ${summary.dishes} dishes, ${summary.cities.length} cities.`,
);
