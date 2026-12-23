const Order = require('../models/Order');
const env = require('../config/env');

const nextStatus = new Map([
  ['PLACED', 'ACCEPTED'],
  ['ACCEPTED', 'PREPARING'],
  ['PREPARING', 'OUT_FOR_DELIVERY'],
  ['OUT_FOR_DELIVERY', 'DELIVERED'],
]);
const timersByOrder = new Map();

function scheduleNextTransition(orderId, currentStatus) {
  const followingStatus = nextStatus.get(currentStatus);
  if (!followingStatus || timersByOrder.has(orderId)) return;

  const timer = setTimeout(() => {
    timersByOrder.delete(orderId);
    Order.findOneAndUpdate(
      { _id: orderId, status: currentStatus },
      { $set: { status: followingStatus } },
      { returnDocument: 'after', runValidators: true },
    )
      .lean()
      .then((order) => {
        if (order) scheduleNextTransition(orderId, followingStatus);
      })
      .catch((error) => {
        console.error(`Order status simulator failed for order ${orderId}`, error);
      });
  }, env.orderStatusDelayMs);

  timer.unref?.();
  timersByOrder.set(orderId, timer);
}

function scheduleOrderProgress(orderId, currentStatus = 'PLACED') {
  scheduleNextTransition(orderId.toString(), currentStatus);
}

function stopOrderProgress(orderId) {
  const key = orderId.toString();
  const timer = timersByOrder.get(key);
  if (timer) clearTimeout(timer);
  timersByOrder.delete(key);
}

async function resumePendingOrders() {
  const activeStatuses = [...nextStatus.keys()];
  const orders = await Order.find({ status: { $in: activeStatuses } })
    .select('_id status')
    .lean();

  for (const order of orders) {
    scheduleOrderProgress(order._id, order.status);
  }
}

function stopAllOrderProgress() {
  for (const timer of timersByOrder.values()) clearTimeout(timer);
  timersByOrder.clear();
}

module.exports = {
  resumePendingOrders,
  scheduleOrderProgress,
  stopAllOrderProgress,
  stopOrderProgress,
};
