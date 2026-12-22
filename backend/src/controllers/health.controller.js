const mongoose = require('mongoose');

function getHealth(req, res) {
  const databaseStates = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  const databaseState = databaseStates[mongoose.connection.readyState] ?? 'unknown';

  return res.status(200).json({
    success: true,
    data: {
      status: 'ok',
      service: 'twiggy-genie-api',
      database: databaseState,
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  });
}

module.exports = { getHealth };
