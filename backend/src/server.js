const app = require('./app');
const { connectToDatabase } = require('./config/database');
const env = require('./config/env');
const mongoose = require('mongoose');
const orderStatusSimulator = require('./services/orderStatusSimulator.service');

async function startServer() {
  await connectToDatabase();
  await orderStatusSimulator.resumePendingOrders();
  const { createMcpApp } = await import('../mcp/src/server.ts');
  app.mcpRouter.use(createMcpApp());

  const server = app.listen(env.port, () => {
    console.info(`Twiggy Genie API and MCP server listening on port ${env.port}`);
  });

  async function shutdown(signal) {
    console.info(`${signal} received; shutting down`);
    orderStatusSimulator.stopAllOrderProgress();
    server.close(async (error) => {
      if (error) {
        console.error('HTTP server shutdown failed', error);
        process.exitCode = 1;
      }

      await mongoose.disconnect();
    });
  }

  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((error) => {
  console.error('Failed to start Twiggy Genie API', error);
  process.exitCode = 1;
});
