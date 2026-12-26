const mongoose = require('mongoose');

function getHealth(req, res) {
  const databaseStates = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  const databaseState = databaseStates[mongoose.connection.readyState] ?? 'unknown';
  const healthy =
    process.env.NODE_ENV !== 'production' || mongoose.connection.readyState === 1;

  return res.status(healthy ? 200 : 503).json({
    success: healthy,
    data: {
      status: healthy ? 'ok' : 'unavailable',
      service: 'twiggy-genie-api',
      database: databaseState,
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  });
}

function getLiveness(_req, res) {
  return res.status(200).json({
    success: true,
    data: {
      status: 'ok',
      service: 'twiggy-genie-api',
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  });
}

module.exports = { getHealth, getLiveness };
