 // src/config/security/s3.config.js
import dotenv from 'dotenv';

dotenv.config();

const s3Config = {
  region: process.env.AWS_S3_REGION || 'us-east-1',
  bucket: process.env.AWS_S3_BUCKET || 'auth-service-phase3-bucket',
  accessKeyId: process.env.AWS_ACCESS_KEY_ID || 'your-access-key-id',
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || 'your-secret-access-key',
  endpoint: process.env.AWS_S3_ENDPOINT || undefined, // Optional for custom endpoints (e.g., MinIO)
};

export default s3Config;
 
