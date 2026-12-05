import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import { env } from '../../../config/env.js';

export function hashCode(code: string) {
  return crypto
    .createHmac('sha256', env.RESET_CODE_SECRET)
    .update(code)
    .digest('hex');
}

export function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export function generateCode() {
  return String(crypto.randomInt(100_000, 1_000_000));
}

export function hashesEqual(a: string, b: string) {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}
