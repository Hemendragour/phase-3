// test-kafka.js
import { Kafka } from 'kafkajs';

// Test Kafka connection with proper error handling
export async function testKafkaConnection() {
    console.log('Starting Kafka connection test...');

    const kafka = new Kafka({
        clientId: 'test-client',
        brokers: ['kafka1:9092', 'kafka2:9093', 'kafka3:9094'],
        connectionTimeout: 10000,
        retry: {
            initialRetryTime: 100,
            retries: 5
        }
    });

    try {
        const admin = kafka.admin();

        console.log('Connecting to Kafka cluster...');
        await admin.connect();
        console.log('✅ Connected to Kafka successfully!');

        const topics = await admin.listTopics();
        console.log('Available topics:', topics);

        const cluster = await admin.describeCluster();
        console.log('Cluster info:', {
            clusterId: cluster.clusterId,
            brokers: cluster.brokers.map(b => `${b.host}:${b.port}`)
        });

        await admin.disconnect();
        console.log('✅ Kafka test completed successfully!');
    } catch (error) {
        console.error('❌ Kafka connection failed:', error.message);
        console.error('Error details:', error);

        console.log('\nTrying localhost connection...');
        const kafkaLocal = new Kafka({
            clientId: 'test-client-local',
            brokers: ['localhost:19092', 'localhost:19093', 'localhost:19094'],
            connectionTimeout: 10000
        });

        try {
            const adminLocal = kafkaLocal.admin();
            await adminLocal.connect();
            console.log('✅ Connected to Kafka via localhost!');
            await adminLocal.disconnect();
        } catch (localError) {
            console.error('❌ Localhost connection also failed');
        }
    }
}

// Export Kafka config generator for auth service
export function getKafkaConfig() {
    const isDocker = process.env.DOCKER_ENV === 'true' || !process.env.LOCAL_DEV;

    if (isDocker) {
        console.log('Using Docker Kafka configuration');
        return {
            clientId: 'auth-service',
            brokers: ['kafka1:9092', 'kafka2:9093', 'kafka3:9094'],
            retry: {
                initialRetryTime: 1000,
                retries: 10
            },
            connectionTimeout: 30000
        };
    } else {
        console.log('Using localhost Kafka configuration');
        return {
            clientId: 'auth-service',
            brokers: ['localhost:19092', 'localhost:19093', 'localhost:19094'],
            retry: {
                initialRetryTime: 1000,
                retries: 10
            },
            connectionTimeout: 30000
        };
    }
}

// Optional: Immediately run test (remove if using this as utility)
testKafkaConnection();
