const mongoose = require('mongoose');
const env = require('./env');

async function connectToDatabase() {
  await mongoose.connect(env.mongoUri, {
    serverSelectionTimeoutMS: 10000,
  });

  console.info('Connected to MongoDB');
  return mongoose.connection;
}

module.exports = { connectToDatabase };
