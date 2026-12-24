function isExplicitConfirmation(message) {
  const normalized = message.trim().toLowerCase().replace(/[.!]+$/g, '');
  return /^(yes|yes,? (?:place|confirm) (?:the )?order|confirm(?: the)? order|place (?:the )?order|place it|order now|go ahead and place (?:the )?order|i confirm)$/.test(normalized);
}

function cartSignature(cart) {
  return JSON.stringify({
    restaurantId: cart.restaurant?.id ?? null,
    items: cart.items.map(({ dish, quantity, unitPrice, lineTotal }) => ({
      dishId: dish.id,
      quantity,
      unitPrice,
      lineTotal,
    })),
    subtotal: cart.subtotal,
    total: cart.total,
  });
}

function formatCart(cart) {
  if (!cart.items.length) return 'Your cart is empty.';
  const lines = cart.items.map(
    ({ dish, quantity, lineTotal }) => `- ${quantity} × ${dish.name}: ₹${lineTotal}`,
  );
  lines.push(`Subtotal: ₹${cart.subtotal}`);
  lines.push(`Restaurant: ${cart.restaurant.name}`);
  return lines.join('\n');
}

function formatPreview(preview) {
  const lines = preview.items.map(
    ({ name, quantity, lineTotal }) => `- ${quantity} × ${name}: ₹${lineTotal}`,
  );
  lines.push(`Restaurant: ${preview.restaurant.name}`);
  lines.push(`Subtotal: ₹${preview.subtotal}`);
  lines.push(`Delivery fee: ₹${preview.deliveryFee}`);
  lines.push(`Total: ₹${preview.total}`);
  return lines.join('\n');
}

function publicPreview(preview) {
  const result = { ...preview };
  delete result.confirmationId;
  return result;
}

module.exports = {
  cartSignature,
  formatCart,
  formatPreview,
  isExplicitConfirmation,
  publicPreview,
};
