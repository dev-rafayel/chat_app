import { z } from 'zod';
import type { Notification } from '../../db/schema.js';

// The list cursor: "<created_at ISO>_<id>" of the last notification sent.
// It carries the position itself, so it still works if that row is deleted
// before the next page is loaded.
export function toCursor(row: Notification): string {
  return `${row.createdAt.toISOString()}_${row.id}`;
}

const CURSOR = /^(.+)_([0-9a-f-]{36})$/;

// ?before=<cursor> -> { createdAt, id }
export const cursorSchema = z
  .string()
  .regex(CURSOR, 'Invalid cursor')
  .transform((s) => {
    const [, at, id] = CURSOR.exec(s)!;
    return { createdAt: at!, id: id! };
  })
  .pipe(z.object({ createdAt: z.iso.datetime(), id: z.uuid() }));

export type Cursor = z.infer<typeof cursorSchema>;
