import { and, eq, isNull, ne } from 'drizzle-orm';
import { AppError } from '@chat/shared/http';
import { db } from '../../db/client.js';
import { users } from '../../db/schema.js';
import { redis } from '../../utils/redis.js';
import { logger } from '../../utils/logger.js';
import { throwIfDuplicate } from '../../utils/duplicates.js';
import {
  DAY_MS,
  DUPLICATE_MESSAGES,
  INVALID_CODE,
  publicUserFields,
} from '../../constants.js';
import {
  CODE_EMAIL_FAILED,
  PHONE_CODE_COOLDOWN_MS,
  PHONE_CODE_MAX_ATTEMPTS,
  PHONE_CODE_TTL_MS,
  PHONE_CODE_WAIT,
  PHONE_CODES_LIMIT,
  PHONE_CODES_PER_DAY,
  SAME_PHONE,
} from './phone.constants.js';
import { generateCode, hashCode, hashesEqual } from '../../utils/crypto.js';
import { sendPhoneChangeEmail } from '../../utils/email.js';

// Changing your phone number takes two steps, so only you can change it
// (not someone who got into your account, e.g. a phone left logged in):
// 1. requestPhoneCode: a code is emailed to you (SMTP, like password reset)
// 2. confirmPhoneChange: that code saves the new number
// The pending change lives in Redis (it expires by itself):
//   phone-change:{userId} = hash { phone, codeHash, attempts }
const pendingKey = (userId: string) => `phone-change:${userId}`;
const cooldownKey = (userId: string) => `phone-change:cooldown:${userId}`;
// code emails sent today
const dailyKey = (userId: string) => `phone-change:daily:${userId}`;

// Step 1. phone: the new number, already E.164 (auth.schemas.ts). Returns
// where the code went (your email, masked), how long until a new one can be
// asked for, and how long this one works.
export async function requestPhoneCode(userId: string, phone: string) {
  const [me] = await db
    .select({ phone: users.phone, email: users.email })
    .from(users)
    .where(and(eq(users.id, userId), isNull(users.deletedAt)));
  if (!me) throw new AppError('User not found', 404);
  if (me.phone === phone) throw new AppError(SAME_PHONE, 400);

  // someone else has it: say so now, not after the email (find-by-phone
  // already tells whether a number is used, so nothing new leaks)
  const [taken] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.phone, phone), ne(users.id, userId)));
  if (taken) throw new AppError(DUPLICATE_MESSAGES.users_phone_idx!, 409);

  // one email a minute. SET NX: only one of two parallel requests gets it
  const free = await redis.set(
    cooldownKey(userId),
    '1',
    'PX',
    PHONE_CODE_COOLDOWN_MS,
    'NX',
  );
  if (!free) throw new AppError(PHONE_CODE_WAIT, 429);

  // a few a day: nobody can flood your inbox
  if (!(await countToday(dailyKey(userId)))) {
    throw new AppError(PHONE_CODES_LIMIT, 429);
  }

  // a new code replaces the previous one (and its attempts)
  const code = generateCode();
  const key = pendingKey(userId);
  await redis
    .multi()
    .del(key)
    .hset(key, { phone, codeHash: hashCode(code), attempts: 0 })
    .pexpire(key, PHONE_CODE_TTL_MS)
    .exec();

  try {
    await sendPhoneChangeEmail(me.email, code);
  } catch (err) {
    logger.error({ err, userId }, 'phone code email failed');
    // the code never arrived: forget it, and let them try again right away
    await redis.del(key, cooldownKey(userId));
    throw new AppError(CODE_EMAIL_FAILED, 502);
  }

  return {
    maskedEmail: maskEmail(me.email),
    resendAfterSeconds: PHONE_CODE_COOLDOWN_MS / 1000,
    expiresInSeconds: PHONE_CODE_TTL_MS / 1000,
  };
}

// "anna.smith@gmail.com" -> "an•••••••@gmail.com": enough to recognize
// your own address, without showing it whole
function maskEmail(email: string): string {
  const at = email.lastIndexOf('@');
  const name = email.slice(0, at);
  const shown = name.slice(0, Math.min(2, name.length - 1));
  return `${shown}${'•'.repeat(name.length - shown.length)}${email.slice(at)}`;
}

// +1 for today; false once over the daily limit. The counter starts
// expiring with its first email
async function countToday(key: string): Promise<boolean> {
  const [[, count]] = (await redis
    .multi()
    .incr(key)
    .pexpire(key, DAY_MS, 'NX')
    .exec()) as [[Error | null, number]];
  return count <= PHONE_CODES_PER_DAY;
}

// Step 2: the emailed code. Right = the number is saved (and the code used
// up); wrong = 400, and after PHONE_CODE_MAX_ATTEMPTS wrong ones the code
// is thrown away (429: ask for a new one). Returns your profile.
export async function confirmPhoneChange(userId: string, code: string) {
  const key = pendingKey(userId);
  const pending = await redis.hgetall(key);
  if (!pending.phone || !pending.codeHash) {
    throw new AppError(INVALID_CODE, 400); // none, or expired
  }

  // claim an attempt BEFORE comparing: HINCRBY runs one at a time, so
  // parallel guesses can't all slip under the limit
  const attempts = await redis.hincrby(key, 'attempts', 1);
  if (attempts > PHONE_CODE_MAX_ATTEMPTS) {
    await redis.del(key);
    throw new AppError('Too many attempts, request a new code', 429);
  }
  if (!hashesEqual(hashCode(code), pending.codeHash)) {
    throw new AppError(INVALID_CODE, 400);
  }

  // use it up. DEL answers 1 only once: of two parallel right answers,
  // only one goes on
  if ((await redis.del(key)) !== 1) throw new AppError(INVALID_CODE, 400);

  let user;
  try {
    [user] = await db
      .update(users)
      .set({ phone: pending.phone, updatedAt: new Date() })
      .where(and(eq(users.id, userId), isNull(users.deletedAt)))
      .returning(publicUserFields);
  } catch (error) {
    // someone else saved this number while the code was on its way
    throwIfDuplicate(error);
    throw error;
  }
  if (!user) throw new AppError('User not found', 404);
  return user;
}
