import crypto from 'node:crypto';
import type { Tx } from '../../../db/client.js';
import { emailVerifications } from '../../../db/schema.js';
import { env } from '../../../config/env.js';
import { ACTIVATION_TTL_MS } from '../constants.js';
import { hashToken } from '../tokens.js';

// Creates a single-use activation token and returns the link to email
export async function createActivationLink(
  tx: Tx,
  userId: string,
): Promise<string> {
  const token = crypto.randomBytes(32).toString('base64url');

  await tx.insert(emailVerifications).values({
    userId,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + ACTIVATION_TTL_MS),
  });

  // a page of the web app, not an API route: mail scanners open links in
  // emails, so a GET must not activate anything. The page POSTs the token.
  const url = new URL('/activate', env.APP_URL);
  url.searchParams.set('token', token);
  return url.toString();
}
