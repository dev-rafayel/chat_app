import { defineConfig } from 'drizzle-kit';

// drizzle-kit doesn't read the root .env by itself, so load it (built into Node 24)
process.loadEnvFile('../../.env');

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts', // where the tables are defined
  out: './drizzle', // where generated migration files go
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
  schemaFilter: ['notifications'], // only ever look at this service's schema
  migrations: {
    // each service keeps its own migration history, so they don't overwrite each other
    table: '__notification_migrations',
  },
});
