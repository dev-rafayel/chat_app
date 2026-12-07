import { z } from 'zod';

// a uuid from a client, always lowercase (Postgres stores it lowercase,
// but JS compares 'B' < 'a', which breaks .sort() and ===)
export const uuidSchema = z.string().toLowerCase().pipe(z.uuid());
