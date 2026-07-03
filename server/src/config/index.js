import dotenv from 'dotenv';
import { cleanEnv, str, port } from 'envalid';

dotenv.config();

const env = cleanEnv(process.env, {
  NODE_ENV: str({ choices: ['development', 'test', 'production'], default: 'development' }),
  PORT: port({ default: 5000 }),
  MONGODB_URI: str({ desc: 'MongoDB Atlas connection string' }),
  FRONTEND_URL: str({ default: 'http://localhost:5173' }),
  SESSION_SECRET: str({ default: 'dev-session-secret-change-in-production' }),
  GITHUB_CLIENT_ID: str({ default: '' }),
  GITHUB_CLIENT_SECRET: str({ default: '' }),
  GITHUB_CALLBACK_URL: str({ default: 'http://localhost:5000/api/auth/github/callback' }),
  ENCRYPTION_KEY: str({ default: '' }),
  WEBHOOK_BASE_URL: str({ default: 'http://localhost:5000' }),
});

function validateAuthConfig() {
  const authConfigured = Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET);

  if (!authConfigured) {
    return;
  }

  if (!env.ENCRYPTION_KEY) {
    throw new Error('ENCRYPTION_KEY is required when GitHub OAuth credentials are configured');
  }

  if (!/^[0-9a-fA-F]{64}$/.test(env.ENCRYPTION_KEY)) {
    throw new Error('ENCRYPTION_KEY must be a 64-character hex string (32 bytes)');
  }

  if (env.NODE_ENV === 'production' && env.SESSION_SECRET === 'dev-session-secret-change-in-production') {
    throw new Error('SESSION_SECRET must be changed in production');
  }
}

validateAuthConfig();

export default env;
