import nodemailer from 'nodemailer';
import { env } from '../../../config/env.js';
import type { Email } from './types.js';
import { RESET_CODE_TTL_MS } from '../constants.js';

const TTL_MINUTES = RESET_CODE_TTL_MS / 60_000;

// Only build a transporter (the SMTP connection settings) if SMTP is configured.
const smtpConfigured = Boolean(env.SMTP_USER && env.SMTP_PASS);

const transporter = smtpConfigured
  ? nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465, // 465: TLS right away; 587: upgrades with STARTTLS
      auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
    })
  : null;

// Called once at startup: logs in to the SMTP server so a wrong password shows
// up immediately, not on the first "forgot password" click.
export async function checkEmailConfig() {
  if (!transporter) {
    console.warn(
      '[email] SMTP not configured (SMTP_USER / SMTP_PASS): reset codes will be printed here instead of emailed.',
    );
    return;
  }

  if (env.SMTP_HOST.includes('gmail') && env.SMTP_PASS!.length !== 16) {
    console.warn(
      `[email] SMTP_PASS has ${env.SMTP_PASS!.length} characters, but Google App Passwords have exactly 16. Use an App Password, not your Gmail password.`,
    );
  }

  try {
    await transporter.verify();
    console.info(`[email] SMTP ready (${env.SMTP_HOST} as ${env.SMTP_USER})`);
  } catch (err) {
    console.error('[email] SMTP login failed:', (err as Error).message);
  }
}

// THROWS on failure, so the caller knows the email didn't go out.
async function sendEmail({ to, subject, text, html }: Email) {
  // dev mode: no SMTP -> print instead of sending
  if (!transporter) {
    console.info(`[email] (SMTP not configured) to=${to} | ${text}`);
    return;
  }

  await transporter.sendMail({
    from: env.SMTP_FROM ?? env.SMTP_USER,
    to,
    subject,
    text,
    html,
  });
}

function resetCodeHtml(code: string) {
  return `
<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:40px 16px;background:#fafaf9;font-family:sans-serif;">
  <div style="max-width:440px;margin:0 auto;background:#fff;border:1px solid #e4e4e7;border-radius:12px;padding:32px;">
    <h1 style="margin:0 0 8px;font-size:20px;color:#18181b;">Password reset</h1>
    <p style="margin:0 0 24px;font-size:14px;color:#52525b;">Enter this code in the app. It expires in ${TTL_MINUTES} minutes.</p>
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
    text: `Your password reset code is ${code}. It expires in ${TTL_MINUTES} minutes.`,
    html: resetCodeHtml(code),
  });
}
