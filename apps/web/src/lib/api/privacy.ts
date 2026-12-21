import { api } from './client';
import type { PrivacySettings } from '@chat/shared';

// Settings → Privacy kept by the chat service: who can add you to groups.
// ("Show when I'm online" is on the account: updatePrivacy in auth.ts)

export function getPrivacySettings(token: string) {
  return api<{ settings: PrivacySettings }>('/privacy', { token });
}

export function updatePrivacySettings(
  token: string,
  settings: PrivacySettings,
) {
  return api<{ settings: PrivacySettings }>('/privacy', {
    method: 'PATCH',
    token,
    body: settings,
  });
}
