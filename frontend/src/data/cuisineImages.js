const cuisineImages = {
  biryani: 'photo-1565557623262-b51c2513a641',
  chinese: 'photo-1563245372-f21724e3856d',
  desserts: 'photo-1488477181946-6428a0291777',
  healthy: 'photo-1512621776951-a57141f2eefd',
  'north indian': 'photo-1546833999-b9f581a1996d',
  'south indian': 'photo-1630383249896-424e482df921',
  'street food': 'photo-1601050690597-df0568f70950',
}

export function getCuisineImage(cuisine) {
  const imageId =
    cuisineImages[cuisine.toLowerCase()] || 'photo-1540189549336-e6e99c3679fe'
  return `https://images.unsplash.com/${imageId}?auto=format&fit=crop&w=720&q=82`
}
