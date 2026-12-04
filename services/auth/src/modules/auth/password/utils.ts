import crypto from 'crypto';
import bcrypt from 'bcrypt';

export function emailToLower(email: string) {
  return email.toLowerCase();
}

export function hashCode(code: string, email: string) {
  return crypto.createHash('sha256').update(`${code}:${email}`).digest('hex');
}

export async function hashPassword(password: string) {
  const salt = await bcrypt.genSalt();
  return bcrypt.hash(password, salt);
}

export function generateCode() {
  return String(crypto.randomInt(100_000, 1_000_000));
}
