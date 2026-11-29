import { z } from 'zod';
import * as dotenv from 'dotenv';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.string().transform(Number).default('3000'),
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z.string().default('15m'),
  REFRESH_TOKEN_EXPIRES_IN_DAYS: z.string().transform(Number).default('60'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug']).default('info'),
  REDIS_URL: z.string().optional(),
  IGDB_CLIENT_ID: z.string().min(1, 'IGDB Client ID is required'),
  IGDB_CLIENT_SECRET: z.string().min(1, 'IGDB Client Secret is required'),
  STEAM_API_KEY: z.string().min(1, 'Steam API Key is required'),
  STEAM_REALM: z.string().url(),
  STEAM_RETURN_URL: z.string().url(),
  FRONTEND_STEAM_CALLBACK_URL: z.string().url(),
});

const parseEnv = () => {
  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    console.error('❌ Invalid environment variables:');
    console.error(result.error.format());
    process.exit(1);
  }

  return result.data;
};

export const env = parseEnv();
