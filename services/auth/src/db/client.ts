import { defineRelations } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { env } from '../config/env.js';
import * as schema from './schema.js';

const pool = new Pool({ connectionString: env.DATABASE_URL, max: 10 });

const relations = defineRelations(schema);

const db = drizzle({ client: pool, relations });

export { db };

// the `tx` a db.transaction() callback receives, for helpers that run inside one
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
