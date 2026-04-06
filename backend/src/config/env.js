const dotenv = require('dotenv');
const { z } = require('zod');

dotenv.config();

const envSchema = z.object({
  PORT: z.string().optional().default('3000'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  
  // Database
  DATABASE_URL: z.string(),
  
  // JWT
  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z.string().default('7d'),
  
  // Redis
  REDIS_HOST: z.string().default('redis'),
  REDIS_PORT: z.string().default('6379'),
  REDIS_PASSWORD: z.string().optional(),
  
  // MinIO
  MINIO_ENDPOINT: z.string().default('minio'),
  MINIO_API_PORT: z.string().default('9000'),
  MINIO_ROOT_USER: z.string(),
  MINIO_ROOT_PASSWORD: z.string(),
  MINIO_BUCKET_IMAGES: z.string().default('marketplace-images'),
  MINIO_USE_SSL: z.preprocess((v) => v === 'true' || v === true, z.boolean().default(false)),
});

// Sync PORT with BACKEND_PORT if it exists
process.env.PORT = process.env.BACKEND_PORT || process.env.PORT || '3000';

const envParsed = envSchema.safeParse(process.env);

if (!envParsed.success) {
  console.error('❌ Invalid environment variables:', envParsed.error.format());
  process.exit(1);
}

module.exports = envParsed.data;
