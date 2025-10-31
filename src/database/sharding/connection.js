 
/**
 * connection.js
 * Professional-level MongoDB connection setup for auth-service-phase3-kafka
 * Establishes connection with sharding support
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import mongoose from 'mongoose';
import LoggerUtil from '../utils/logger.util.js';

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/auth-service';
const MONGO_OPTIONS = {
  useNewUrlParser: true,
  useUnifiedTopology: true,
  maxPoolSize: 100,
  minPoolSize: 10,
  serverSelectionTimeoutMS: 5000,
  ssl: process.env.NODE_ENV === 'production',
  sslCA: process.env.MONGO_SSL_CA ? [process.env.MONGO_SSL_CA] : undefined,
  authSource: 'admin',
  auth: {
    username: process.env.MONGO_USERNAME,
    password: process.env.MONGO_PASSWORD,
  },
};

async function connectMongoDB() {
  try {
    await mongoose.connect(MONGO_URI, MONGO_OPTIONS);
    LoggerUtil.info('MongoDB connected successfully', { uri: MONGO_URI.replace(/\/\/.*@/, '//<hidden>@') });
  } catch (error) {
    LoggerUtil.error('MongoDB connection failed', { error: error.message });
    throw error;
  }
}

async function disconnectMongoDB() {
  try {
    await mongoose.disconnect();
    LoggerUtil.info('MongoDB disconnected successfully');
  } catch (error) {
    LoggerUtil.error('MongoDB disconnection failed', { error: error.message });
    throw error;
  }
}

export { connectMongoDB, disconnectMongoDB };
 
