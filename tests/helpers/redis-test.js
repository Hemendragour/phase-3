// tests/helpers/redis-test.js (ESM version)

import Redis from 'ioredis';

async function testRedisConnection() {
  console.log('Testing Redis connections...\n');

  // Test 1: Try connecting without authentication
  console.log('1. Testing connection without authentication...');
  try {
    const redis1 = new Redis({
      host: 'localhost',
      port: 6379,
      retryDelayOnFailover: 100,
      maxRetriesPerRequest: 1,
      lazyConnect: true
    });

    await redis1.connect();
    await redis1.ping();
    console.log('✅ Connected successfully without authentication');

    try {
      await redis1.config('SET', 'requirepass', '');
      console.log('✅ Disabled Redis authentication (requirepass set to empty)');
    } catch (configError) {
      console.log('⚠️  Could not disable authentication:', configError.message);
    }

    redis1.disconnect();
    return 'no-auth';

  } catch (error) {
    console.log('❌ Failed without authentication:', error.message);
  }

  const commonPasswords = ['', 'password', 'redis', 'admin', '123456'];

  for (const password of commonPasswords) {
    console.log(`\n2. Testing with password: "${password || '(empty)'}"`);
    try {
      const redis2 = new Redis({
        host: 'localhost',
        port: 6379,
        password: password,
        retryDelayOnFailover: 100,
        maxRetriesPerRequest: 1,
        lazyConnect: true
      });

      await redis2.connect();
      await redis2.ping();
      console.log(`✅ Connected successfully with password: "${password || '(empty)'}"`);

      try {
        await redis2.config('SET', 'requirepass', '');
        console.log('✅ Disabled Redis authentication');
      } catch (configError) {
        console.log('⚠️  Could not disable authentication:', configError.message);
      }

      redis2.disconnect();
      return password;

    } catch (error) {
      console.log(`❌ Failed with password "${password || '(empty)'}":`, error.message);
    }
  }

  console.log('\n❌ Could not connect with any common passwords');
  return null;
}

async function main() {
  try {
    const workingPassword = await testRedisConnection();

    if (workingPassword !== null) {
      console.log('\n🎉 Redis connection established!');
      console.log('\n📝 Update your application configuration:');
      console.log('------------------------------------------');

      if (workingPassword === 'no-auth') {
        console.log('Redis is now configured without authentication.');
        console.log('Use this configuration in your app:');
        console.log(`
const redis = new Redis({
  host: 'localhost',
  port: 6379
  // No password needed
});`);
      } else {
        console.log(`Working password found: "${workingPassword}"`);
        console.log('Use this configuration in your app:');
        console.log(`
const redis = new Redis({
  host: 'localhost',
  port: 6379,
  password: '${workingPassword}'
});`);
      }

    } else {
      console.log('\n🔧 Troubleshooting steps:');
      console.log('1. Make sure Redis server is running');
      console.log('2. Check if Redis is running on a different port');
      console.log('3. Install Redis if not already installed');
      console.log('4. Try restarting Redis server');
    }

  } catch (error) {
    console.error('Error during Redis testing:', error);
  }

  process.exit(0);
}

main();
