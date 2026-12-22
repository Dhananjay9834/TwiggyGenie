const EARTH_RADIUS_KM = 6371;
const ROAD_DISTANCE_FACTOR = 1.3;
const AVERAGE_DELIVERY_SPEED_KMPH = 20;

function calculateDeliveryEta({ restaurant, prepMinutes, deliveryLat, deliveryLng }) {
  const toRadians = (degrees) => (degrees * Math.PI) / 180;
  const latitudeDifference = toRadians(deliveryLat - restaurant.lat);
  const longitudeDifference = toRadians(deliveryLng - restaurant.lng);
  const restaurantLatitude = toRadians(restaurant.lat);
  const deliveryLatitude = toRadians(deliveryLat);
  const haversine =
    Math.sin(latitudeDifference / 2) ** 2 +
    Math.cos(restaurantLatitude) *
      Math.cos(deliveryLatitude) *
      Math.sin(longitudeDifference / 2) ** 2;
  const straightLineDistanceKm =
    2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(Math.min(1, haversine)));
  const estimatedRoadDistanceKm = straightLineDistanceKm * ROAD_DISTANCE_FACTOR;
  const travelMinutes = Math.ceil(
    (estimatedRoadDistanceKm / AVERAGE_DELIVERY_SPEED_KMPH) * 60,
  );

  return {
    straightLineDistanceKm: Number(straightLineDistanceKm.toFixed(2)),
    estimatedRoadDistanceKm: Number(estimatedRoadDistanceKm.toFixed(2)),
    preparationMinutes: prepMinutes,
    travelMinutes,
    estimatedMinutes: prepMinutes + travelMinutes,
    guaranteed: false,
  };
}

module.exports = { calculateDeliveryEta };
