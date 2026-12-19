import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import type { Email } from '../types.js';
import { ACTIVATION_TTL_HOURS } from '../modules/activation/activation.constants.js';
import { PHONE_CODE_TTL_MINUTES } from '../modules/phone/phone.constants.js';
import { RESET_CODE_TTL_MINUTES } from '../modules/password/password.constants.js';
import { logger } from './logger.js';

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
    logger.warn(
      'SMTP not configured (SMTP_USER / SMTP_PASS): reset codes will be logged instead of emailed',
    );
    return;
  }

  if (env.SMTP_HOST.includes('gmail') && env.SMTP_PASS!.length !== 16) {
    logger.warn(
      { length: env.SMTP_PASS!.length },
      'SMTP_PASS is not 16 characters: Google needs an App Password, not your Gmail password',
    );
  }

  try {
    await transporter.verify();
    logger.info({ host: env.SMTP_HOST, user: env.SMTP_USER }, 'SMTP ready');
  } catch (err) {
    logger.error({ err }, 'SMTP login failed');
  }
}

// THROWS on failure, so the caller knows the email didn't go out.
async function sendEmail({ to, subject, text, html }: Email) {
  // dev mode: no SMTP -> print instead of sending
  if (!transporter) {
    logger.info({ to, text }, 'email not sent (SMTP not configured)');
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

// a code email: a title, one line of explanation, the big code
function codeHtml(title: string, explanation: string, code: string) {
  return `
<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:40px 16px;background:#fafaf9;font-family:sans-serif;">
  <div style="max-width:440px;margin:0 auto;background:#fff;border:1px solid #e4e4e7;border-radius:12px;padding:32px;">
    <h1 style="margin:0 0 8px;font-size:20px;color:#18181b;">${title}</h1>
    <p style="margin:0 0 24px;font-size:14px;color:#52525b;">${explanation}</p>
    <p style="margin:0 0 24px;font-size:32px;font-weight:700;letter-spacing:6px;color:#18181b;">${code}</p>
    <p style="margin:0;font-size:12px;color:#a1a1aa;">If you didn't ask for this, ignore this email.</p>
  </div>
</body>
</html>`;
}

function resetCodeHtml(code: string) {
  return `
<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:40px 16px;background:#fafaf9;font-family:sans-serif;">
  <div style="max-width:440px;margin:0 auto;background:#fff;border:1px solid #e4e4e7;border-radius:12px;padding:32px;">
    <h1 style="margin:0 0 8px;font-size:20px;color:#18181b;">Password reset</h1>
    <p style="margin:0 0 24px;font-size:14px;color:#52525b;">Enter this code in the app. It expires in ${RESET_CODE_TTL_MINUTES} minutes.</p>
    <p style="margin:0 0 24px;font-size:32px;font-weight:700;letter-spacing:6px;color:#18181b;">${code}</p>
    <p style="margin:0;font-size:12px;color:#a1a1aa;">If you didn't ask for this, ignore this email.</p>
  </div>
</body>
</html>`;
}

function activationHtml(link: string) {
  return `
<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:40px 16px;background:#fafaf9;font-family:sans-serif;">
  <div style="max-width:440px;margin:0 auto;background:#fff;border:1px solid #e4e4e7;border-radius:12px;padding:32px;">
    <h1 style="margin:0 0 8px;font-size:20px;color:#18181b;">Activate your account</h1>
    <p style="margin:0 0 24px;font-size:14px;color:#52525b;">Click the button to activate your account and sign in. The link works once and expires in ${ACTIVATION_TTL_HOURS} hours.</p>
    <a href="${link}" style="display:inline-block;margin:0 0 24px;padding:12px 20px;background:#18181b;color:#fff;border-radius:8px;font-size:14px;font-weight:600;text-decoration:none;">Activate account</a>
    <p style="margin:0;font-size:12px;color:#a1a1aa;">If you didn't create an account, ignore this email: it will be removed automatically.</p>
  </div>
</body>
</html>`;
}

export function sendActivationEmail(to: string, link: string) {
  return sendEmail({
    to,
    subject: 'Activate your account',
    text: `Activate your account: ${link}\nThe link works once and expires in ${ACTIVATION_TTL_HOURS} hours.`,
    html: activationHtml(link),
  });
}

export function sendPasswordResetEmail(to: string, code: string) {
  return sendEmail({
    to,
    subject: 'Your password reset code',
    text: `Your password reset code is ${code}. It expires in ${RESET_CODE_TTL_MINUTES} minutes.`,
    html: resetCodeHtml(code),
  });
}

// changing your phone number: the code that confirms it's you
export function sendPhoneChangeEmail(to: string, code: string) {
  return sendEmail({
    to,
    subject: 'Your code to change your phone number',
    text: `Your code to change the phone number of your account is ${code}. It expires in ${PHONE_CODE_TTL_MINUTES} minutes. If you didn't ask for it, ignore this email.`,
    html: codeHtml(
      'Change your phone number',
      `Enter this code in the app to save your new number. It expires in ${PHONE_CODE_TTL_MINUTES} minutes.`,
      code,
    ),
  });
}
