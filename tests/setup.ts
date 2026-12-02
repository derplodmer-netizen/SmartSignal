// Test-only configuration (never real secrets)
process.env.BROKER_CLIENT_ID = "test-client";
process.env.BROKER_CLIENT_SECRET = "test-secret";
process.env.BROKER_REDIRECT_URI = "https://app.test/auth/callback";
process.env.BROKER_API_URL = "https://broker.test/v1";
process.env.PARTNER_API_URL = "https://partner.test/v1";
process.env.PARTNER_API_KEY = "binp_test";
process.env.BINODEX_REF_CODE = "REF123";
process.env.SESSION_SECRET = "x".repeat(48);
process.env.TOKEN_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
process.env.DATABASE_URL = process.env.DATABASE_URL ?? "postgresql://test:test@localhost:5432/test";
