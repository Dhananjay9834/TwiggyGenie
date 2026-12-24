const { formatCart, formatPreview, publicPreview } = require('./confirmation');

function confirmationResponse(preview, highAmount = false) {
  return {
    message: `${highAmount ? 'This order exceeds ₹2,000 and needs a second confirmation.' : 'Please confirm before I place this order.'}\n\n${formatPreview(preview)}\n\nReply "confirm order" to continue, or tell me what to change.`,
    preview: publicPreview(preview),
  };
}

function cartResponse(cart, lead = 'Here is your complete cart:') {
  return { message: `${lead}\n\n${formatCart(cart)}`, cart };
}

function errorResponse(error) {
  return { message: `I couldn't complete that safely: ${error.message}` };
}

module.exports = { cartResponse, confirmationResponse, errorResponse };
