import { env } from '../../../config/env.js';
import type { Email } from './types.js';

// Sends through Resend's HTTP API (just a fetch, no library needed).
// THROWS on failure, so the caller knows the email didn't go out.
async function sendEmail({ to, subject, text, html }: Email) {
  // dev mode: no API key -> print instead of sending
  if (!env.RESEND_API_KEY) {
    console.info(`[email] (no RESEND_API_KEY) to=${to} | ${text}`);
    return;
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
    },
    body: JSON.stringify({ from: env.RESEND_FROM, to, subject, text, html }),
  });

  if (!response.ok) {
    const data = (await response.json().catch(() => ({}))) as {
      message?: string;
    };
    throw new Error(
      `Resend failed (${response.status}): ${data.message ?? response.statusText}`,
    );
  }
}

function resetCodeHtml(code: string) {
  return `
<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:40px 16px;background:#fafaf9;font-family:sans-serif;">
  <div style="max-width:440px;margin:0 auto;background:#fff;border:1px solid #e4e4e7;border-radius:12px;padding:32px;">
    <h1 style="margin:0 0 8px;font-size:20px;color:#18181b;">Password reset</h1>
    <p style="margin:0 0 24px;font-size:14px;color:#52525b;">Enter this code in the app. It expires in 15 minutes.</p>
    <p style="margin:0 0 24px;font-size:32px;font-weight:700;letter-spacing:6px;color:#18181b;">${code}</p>
    <p style="margin:0;font-size:12px;color:#a1a1aa;">If you didn't ask for this, ignore this email.</p>
  </div>
</body>
</html>`;
}

export function sendPasswordResetEmail(to: string, code: string) {
  return sendEmail({
    to,
    subject: 'Your password reset code',
    text: `Your password reset code is ${code}. It expires in 15 minutes.`,
    html: resetCodeHtml(code),
  });
}
