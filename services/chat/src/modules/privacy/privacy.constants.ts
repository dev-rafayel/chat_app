import type { PrivacySettings } from '@chat/shared';

// Constants used only by the privacy module

// someone who never opened Settings → Privacy
export const DEFAULT_PRIVACY: PrivacySettings = { groupAdd: 'everyone' };
