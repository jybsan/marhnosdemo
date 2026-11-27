import 'dotenv/config';

export const config = {
  port: parseInt(process.env.PORT || '3001'),
  host: process.env.HOST || '0.0.0.0',
  nodeEnv: process.env.NODE_ENV || 'development',
  isDev: process.env.NODE_ENV !== 'production',

  database: {
    url: process.env.DATABASE_URL,
  },

  jwt: {
    secret: process.env.JWT_SECRET || 'dev-secret-change-in-production',
  },

  // Default AD config (overridden by per-company DB config)
  ad: {
    host: process.env.AD_HOST,
    port: parseInt(process.env.AD_PORT || '389'),
    baseDn: process.env.AD_BASE_DN,
    bindUser: process.env.AD_BIND_USER,
    bindPass: process.env.AD_BIND_PASS,
    useSsl: process.env.AD_USE_SSL === 'true',
  },
};
