const app = require('./app');
const { connectToDatabase } = require('./config/database');
const env = require('./config/env');
const mongoose = require('mongoose');

async function startServer() {
  await connectToDatabase();

  const server = app.listen(env.port, () => {
    console.info(`Twiggy Genie API listening on port ${env.port}`);
  });

  async function shutdown(signal) {
    console.info(`${signal} received; shutting down`);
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
