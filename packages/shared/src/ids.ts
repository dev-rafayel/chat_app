import { z } from 'zod';

// a uuid from a client, always lowercase (Postgres stores it lowercase,
// but JS compares 'B' < 'a', which breaks .sort() and ===)
export const uuidSchema = z.string().toLowerCase().pipe(z.uuid());

// a message id (ULID) from a client, always uppercase like the ones we make
export const ulidSchema = z.string().toUpperCase().pipe(z.ulid());
