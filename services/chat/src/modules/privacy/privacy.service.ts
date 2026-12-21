import { and, eq, inArray, sql } from 'drizzle-orm';
import type { PrivacySettings } from '@chat/shared';
import { db, type DbOrTx } from '../../db/client.js';
import { conversations, userSettings } from '../../db/schema.js';
import { DEFAULT_PRIVACY } from './privacy.constants.js';

// Settings → Privacy that the chat service checks: "Who can add me to
// groups". No row = the defaults

// GET /privacy
export async function getPrivacy(userId: string): Promise<PrivacySettings> {
  const [row] = await db
    .select({ groupAdd: userSettings.groupAdd })
    .from(userSettings)
    .where(eq(userSettings.userId, userId));
  return row ?? DEFAULT_PRIVACY;
}

// PATCH /privacy: saves it (the row is made the first time)
export async function updatePrivacy(
  userId: string,
  settings: PrivacySettings,
): Promise<PrivacySettings> {
  const [row] = await db
    .insert(userSettings)
    .values({ userId, ...settings })
    .onConflictDoUpdate({ target: userSettings.userId, set: settings })
    .returning({ groupAdd: userSettings.groupAdd });
  return row!;
}

// Which of `userIds` don't let `adderId` put them in a group: "nobody", or
// "contacts" without a direct chat with messages between the two of them
export async function refuseGroupAdd(
  executor: DbOrTx,
  adderId: string,
  userIds: string[],
): Promise<string[]> {
  if (userIds.length === 0) return [];
  // a direct chat between them (either order) that someone wrote in
  const chattedWithAdder = sql`exists (
    select 1 from ${conversations}
    where ${conversations.type} = 'direct'
      and ${conversations.lastMessageAt} is not null
      and ((${conversations.userAId} = ${userSettings.userId} and ${conversations.userBId} = ${adderId})
        or (${conversations.userAId} = ${adderId} and ${conversations.userBId} = ${userSettings.userId}))
  )`;
  const rows = await executor
    .select({ userId: userSettings.userId })
    .from(userSettings)
    .where(
      and(
        inArray(userSettings.userId, userIds),
        sql`(${userSettings.groupAdd} = 'nobody' or (${userSettings.groupAdd} = 'contacts' and not ${chattedWithAdder}))`,
      ),
    );
  return rows.map((r) => r.userId);
}
