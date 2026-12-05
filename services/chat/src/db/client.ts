import { defineRelations } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.js';
import { env } from '../config/env.js';

const pool = new Pool({ connectionString: env.DATABASE_URL, max: 10 });

const relations = defineRelations(schema);

const db = drizzle({ client: pool, relations });

export { db };
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type DbOrTx = typeof db | Tx;
