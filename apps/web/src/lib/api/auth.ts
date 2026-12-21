import { api } from './client';
import type {
  AuthResponse,
  User,
  Profile,
  Birthday,
  Visibility,
  VisibilityField,
  MessageResponse,
  ResetCodeResponse,
} from '../types';
import type { WsTicketResponse } from '@chat/shared';

// auth endpoints: register, log in / out, your profile and account

// creates the account NOT activated: no session, an activation link is emailed
export function register(input: {
  username: string;
  email: string;
  password: string;
  phone: string; // international, "+374 91 234567"
}) {
  return api<{ user: User; activationRequired: true }>('/auth/register', {
    method: 'POST',
    body: input,
  });
}

// your own profile; for now only the display name (the welcome screen)

export function updateMe(token: string, displayName: string) {
  return api<{ user: User }>('/auth/me', {
    method: 'PATCH',
    token,
    body: { displayName },
  });
}

// the token from the emailed link -> activated AND signed in (like login)

export function activate(token: string) {
  return api<AuthResponse>('/auth/activate', {
    method: 'POST',
    body: { token },
  });
}

// always the same answer, whether the account exists or not

export function resendActivation(email: string) {
  return api<MessageResponse>('/auth/resend-activation', {
    method: 'POST',
    body: { email },
  });
}

export function login(username: string, password: string) {
  return api<AuthResponse>('/auth/login', {
    method: 'POST',
    body: { username, password },
  });
}

export function logout() {
  return api<void>('/auth/logout', {
    method: 'POST',
  });
}

export function me(accessToken: string) {
  return api<{ user: User }>('/auth/me', { token: accessToken });
}

// the same endpoint, typed with everything it returns (email, phone, ...)

export function getProfile(accessToken: string) {
  return api<{ user: Profile }>('/auth/me', { token: accessToken });
}

// Settings → Account: a new username or phone ("+374 91 234567");
// answers with your whole profile, saved
// your profile photo: `photo` is the square image from squarePhoto()

export function uploadAvatar(accessToken: string, photo: Blob) {
  return api<{ user: Profile }>('/auth/me/avatar', {
    method: 'PUT',
    token: accessToken,
    body: photo,
  });
}

// back to the letter circle

export function removeAvatar(accessToken: string) {
  return api<{ user: Profile }>('/auth/me/avatar', {
    method: 'DELETE',
    token: accessToken,
  });
}

export function updateAccount(
  accessToken: string,
  changes: { username: string },
) {
  return api<{ user: Profile }>('/auth/me', {
    method: 'PATCH',
    token: accessToken,
    body: changes,
  });
}

// changing your phone, step 1: phone is the NEW number ("+374 91 234567");
// a code is emailed to you. maskedEmail: where it went ("an•••@gmail.com").
// The next one can be asked for after resendAfterSeconds

export function requestPhoneCode(accessToken: string, phone: string) {
  return api<{
    maskedEmail: string;
    resendAfterSeconds: number;
    expiresInSeconds: number;
  }>('/auth/me/phone/code', {
    method: 'POST',
    token: accessToken,
    body: { phone },
  });
}

// step 2: that code saves the number; answers with your profile

export function confirmPhoneChange(accessToken: string, code: string) {
  return api<{ user: Profile }>('/auth/me/phone', {
    method: 'POST',
    token: accessToken,
    body: { code },
  });
}

// Settings → Account → Delete account (soft delete). Every session ends,
// this one too: the caller then logs out locally.
export function deleteAccount(accessToken: string, currentPassword: string) {
  return api<void>('/auth/me', {
    method: 'DELETE',
    token: accessToken,
    body: { currentPassword },
  });
}

// Settings → Privacy; answers with your whole profile, saved
// Settings → Account. Other devices are logged out, this one stays.

export function changePassword(
  accessToken: string,
  currentPassword: string,
  newPassword: string,
) {
  return api<void>('/auth/change-password', {
    method: 'POST',
    token: accessToken,
    body: { currentPassword, newPassword },
  });
}

export function updatePrivacy(accessToken: string, showOnline: boolean) {
  return api<{ user: Profile }>('/auth/me', {
    method: 'PATCH',
    token: accessToken,
    body: { showOnline },
  });
}

// Settings → Privacy → Phone number / Birthday: who sees it
export function updateVisibility(
  accessToken: string,
  field: VisibilityField,
  value: Visibility,
) {
  return api<{ user: Profile }>('/auth/me', {
    method: 'PATCH',
    token: accessToken,
    body: { [field]: value },
  });
}

// Settings → Profile → Birthday: set it, or null to remove it
export function updateBirthday(accessToken: string, birthday: Birthday | null) {
  return api<{ user: Profile }>('/auth/me', {
    method: 'PATCH',
    token: accessToken,
    body: { birthday },
  });
}

// password reset

// email the user a 6-digit code

export function requestResetCode(email: string) {
  return api<ResetCodeResponse>('/auth/forgot-password', {
    method: 'POST',
    body: { email },
  });
}

// check the code

export function verifyResetCode(email: string, code: string) {
  return api<MessageResponse>('/auth/verify-reset-code', {
    method: 'POST',
    body: { email, code },
  });
}

// set the new password

export function resetPassword(
  email: string,
  code: string,
  newPassword: string,
) {
  return api<MessageResponse>('/auth/reset-password', {
    method: 'POST',
    body: { email, code, newPassword },
  });
}

export function getWsTicket(token: string) {
  return api<WsTicketResponse>('/ws-ticket', {
    method: 'POST',
    token,
  });
}
