// src/config/environment.js
export const config = {
  env: process.env.NODE_ENV || 'development',
  isDevelopment: process.env.NODE_ENV !== 'production',
  
  // Feature flags for development
  features: {
    useKafka: process.env.USE_KAFKA === 'true',
    useRedisCluster: process.env.USE_REDIS_CLUSTER === 'true',
    useJaeger: process.env.USE_JAEGER === 'true'
  },
  
  // Service configurations
  kafka: {
    enabled: process.env.USE_KAFKA === 'true',
    brokers: process.env.KAFKA_BROKERS?.split(',') || ['localhost:9092'],
    ssl: process.env.NODE_ENV === 'production',
    sasl: process.env.NODE_ENV === 'production' ? {
      mechanism: 'plain',
      username: process.env.KAFKA_USERNAME,
      password: process.env.KAFKA_PASSWORD
    } : undefined
  },
  
  redis: {
    single: {
      host: process.env.REDIS_HOST || 'localhost',
     port: parseInt(process.env.REDIS_PORT || '7001')
    },
    cluster: {
      enabled: process.env.USE_REDIS_CLUSTER === 'true',
      nodes: process.env.REDIS_CLUSTER_NODES?.split(',').map(node => {
        const [host, port] = node.split(':');
        return { host, port: parseInt(port) };
      }) || []
    }
  },
  
  mongodb: {
    uri: process.env.MONGODB_URI || 'mongodb://localhost:27017/auth_db?retryWrites=true&w=majority'
  },
  
  jaeger: {
    enabled: process.env.USE_JAEGER === 'true',
    endpoint: process.env.JAEGER_ENDPOINT || 'http://localhost:14268/api/traces'
  }
};

// src/utils/service-factory.js
import { config } from '../config/environment.js';

// Mock implementations for development
class MockKafkaProducer {
  constructor(options) {
    this.topic = options.topic;
    console.log(`[MockKafkaProducer] Initialized for topic: ${this.topic}`);
  }
  
  async connect() {
    console.log(`[MockKafkaProducer] Connected (mock mode)`);
    return Promise.resolve();
  }
  
  async send({ topic, messages }) {
    console.log(`[MockKafkaProducer] Sending to ${topic}:`, messages.map(m => ({
      value: typeof m.value === 'string' ? m.value : JSON.stringify(m.value)
    })));
    return Promise.resolve();
  }
  
  async disconnect() {
    console.log(`[MockKafkaProducer] Disconnected (mock mode)`);
    return Promise.resolve();
  }
}

class MockKafkaConsumer {
  constructor(options) {
    this.groupId = options.groupId;
    console.log(`[MockKafkaConsumer] Initialized for group: ${this.groupId}`);
  }
  
  async connect() {
    console.log(`[MockKafkaConsumer] Connected (mock mode)`);
    return Promise.resolve();
  }
  
  async subscribe({ topic }) {
    console.log(`[MockKafkaConsumer] Subscribed to topic: ${topic} (mock mode)`);
    return Promise.resolve();
  }
  
  async run({ eachMessage }) {
    console.log(`[MockKafkaConsumer] Running (mock mode)`);
    // Simulate receiving a message after 5 seconds
    setTimeout(() => {
      eachMessage({
        topic: 'test-topic',
        partition: 0,
        message: {
          offset: '0',
          value: Buffer.from(JSON.stringify({ test: 'message' }))
        }
      });
    }, 5000);
    return Promise.resolve();
  }
  
  async disconnect() {
    console.log(`[MockKafkaConsumer] Disconnected (mock mode)`);
    return Promise.resolve();
  }
}

class MockRedisCluster {
  constructor() {
    this.data = new Map();
    console.log(`[MockRedisCluster] Initialized (mock mode)`);
  }
  
  async connect() {
    console.log(`[MockRedisCluster] Connected (mock mode)`);
    return Promise.resolve();
  }
  
  async get(key) {
    return this.data.get(key) || null;
  }
  
  async set(key, value, mode, duration) {
    this.data.set(key, value);
    if (mode === 'EX' && duration) {
      setTimeout(() => this.data.delete(key), duration * 1000);
    }
    return 'OK';
  }
  
  async del(key) {
    return this.data.delete(key) ? 1 : 0;
  }
  
  async exists(key) {
    return this.data.has(key) ? 1 : 0;
  }
  
  async disconnect() {
    console.log(`[MockRedisCluster] Disconnected (mock mode)`);
    return Promise.resolve();
  }
}

// Factory functions
export async function createKafkaProducer(options) {
  if (!config.kafka.enabled) {
    return new MockKafkaProducer(options);
  }
  
  // Use real Kafka producer when enabled
  const { Kafka } = await import('kafkajs');
  const kafka = new Kafka({
    clientId: 'auth-service',
    brokers: config.kafka.brokers,
    ssl: config.kafka.ssl,
    sasl: config.kafka.sasl
  });
  return kafka.producer();
}

export async function createKafkaConsumer(options) {
  if (!config.kafka.enabled) {
    return new MockKafkaConsumer(options);
  }
  
  // Use real Kafka consumer when enabled
  const { Kafka } = await import('kafkajs');
  const kafka = new Kafka({
    clientId: 'auth-service',
    brokers: config.kafka.brokers,
    ssl: config.kafka.ssl,
    sasl: config.kafka.sasl
  });
  return kafka.consumer(options);
}

export async function createRedisCluster() {
  if (!config.redis.cluster.enabled) {
    return new MockRedisCluster();
  }
  
  // Use real Redis cluster when enabled
  const Redis = await import('ioredis');
  return new Redis.Cluster(config.redis.cluster.nodes);
}

// src/app.js - Modified initialization
import { config } from './config/environment.js';
import { createKafkaProducer, createRedisCluster } from './utils/service-factory.js';

async function initializeServices() {
  const services = {};
  
  try {
    // Initialize Redis (single instance - this seems to work fine)
    console.log('Connecting to Redis...');
    // Your existing Redis connection code here
    
    // Initialize Redis Cluster (with mock fallback)
    if (config.redis.cluster.enabled || config.isDevelopment) {
      console.log('Initializing Redis Cluster...');
      services.redisCluster = await createRedisCluster();
      await services.redisCluster.connect();
    }
    
    // Initialize Kafka Producer (with mock fallback)
    console.log('Initializing Kafka Producer...');
    services.kafkaProducer = await createKafkaProducer({ 
      topic: 'audit.events' 
    });
    await services.kafkaProducer.connect();
    
    // Initialize MongoDB (keep existing code)
    console.log('Connecting to MongoDB...');
    // Your existing MongoDB connection code here
    
    // Initialize Jaeger (optional in development)
    if (config.jaeger.enabled) {
      console.log('Initializing Jaeger...');
      // Your existing Jaeger initialization code
    } else {
      console.log('Jaeger tracing disabled in development mode');
    }
    
    return services;
  } catch (error) {
    console.error('Service initialization failed:', error);
    throw error;
  }
}

// Example usage in your application
export async function startApp() {
  try {
    const services = await initializeServices();
    
    // Your application startup code here
    console.log('Application started successfully!');
    
    // Example: Send an audit event
    await services.kafkaProducer.send({
      topic: 'audit.events',
      messages: [{
        value: JSON.stringify({
          event: 'APP_STARTED',
          timestamp: new Date().toISOString(),
          service: 'auth-service'
        })
      }]
    });
    
  } catch (error) {
    console.error('Failed to start application:', error);
    process.exit(1);
  }
}
