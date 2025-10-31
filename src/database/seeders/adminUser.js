 
/**
 * adminUser.js
 * Professional-level seeder for default admin user in auth-service-phase3-kafka
 * Creates admin user for initial setup
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import LoggerUtil from '../../utils/logger.util.js';
import CryptoUtil from '../../utils/crypto.util.js';

const ADMIN_USER = {
  userId: CryptoUtil.generateUUID(),
  email: process.env.ADMIN_EMAIL || 'admin@xai.com',
  password: process.env.ADMIN_PASSWORD || 'SecureAdminPass123!',
  role: 'admin',
  createdAt: new Date(),
};

async function seedAdminUser() {
  try {
    const users = mongoose.connection.collection('users');
    const existing = await users.findOne({ email: ADMIN_USER.email });

    if (!existing) {
      const hashedPassword = await bcrypt.hash(ADMIN_USER.password, 12);
      await users.insertOne({
        ...ADMIN_USER,
        password: hashedPassword,
      });
      LoggerUtil.info('Admin user seeded successfully', { email: ADMIN_USER.email });
    } else {
      LoggerUtil.info('Admin user already exists', { email: ADMIN_USER.email });
    }
  } catch (error) {
    LoggerUtil.error('Admin user seeding failed', { error: error.message });
    throw error;
  }
}

export default seedAdminUser;
 
