// Runs before any test module is imported (see jest.config.js `setupFiles`).
// src/config/env.ts validates process.env at import time and calls
// process.exit(1) if required vars are missing — which otherwise crashes
// the whole Jest worker on a clean checkout with no .env file.
process.env.NODE_ENV = process.env.NODE_ENV || 'test';
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://test:test@localhost:5432/test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-at-least-32-characters-long';
process.env.JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '15m';
process.env.REFRESH_TOKEN_EXPIRES_IN_DAYS = process.env.REFRESH_TOKEN_EXPIRES_IN_DAYS || '60';
process.env.IGDB_CLIENT_ID = process.env.IGDB_CLIENT_ID || 'test-igdb-client-id';
process.env.IGDB_CLIENT_SECRET = process.env.IGDB_CLIENT_SECRET || 'test-igdb-client-secret';
process.env.STEAM_API_KEY = process.env.STEAM_API_KEY || 'test-steam-api-key';
process.env.STEAM_REALM = process.env.STEAM_REALM || 'http://localhost:3000';
process.env.STEAM_RETURN_URL = process.env.STEAM_RETURN_URL || 'http://localhost:3000/api/auth/steam/callback';
process.env.FRONTEND_STEAM_CALLBACK_URL = process.env.FRONTEND_STEAM_CALLBACK_URL || 'http://localhost:3001/auth/steam/callback';
