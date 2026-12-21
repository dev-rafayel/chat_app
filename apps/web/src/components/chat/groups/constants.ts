// Constants used only by the groups components

// Groups. Must match GROUP_MEMBERS_MAX / GROUP_TITLE_MAX in
// packages/shared/src/chat/constants.ts (copied, like the typing ones)
export const GROUP_MEMBERS_MAX = 50; // including the creator

export const GROUP_TITLE_MAX = 64;

export const REMOVE_GROUP_PHOTO_CONFIRM_TEXTS = [
  'Remove group photo?',
  'The group will show its default picture again.',
  'Remove',
] as const;

// the admins' switches in the group info (also the switches' labels)
export const ONLY_ADMINS_SEND_LABEL = 'Only admins can send messages';
export const ONLY_ADMINS_ADD_LABEL = 'Only admins can add members';
export const GROUP_SETTING_FAILED_TEXT =
  "Couldn't save the setting. Try again.";

// Groups

export function REMOVE_MEMBER_CONFIRM_TEXTS(name: string) {
  return [
    `Remove ${name}?`,
    `${name} will no longer be in this group or get its messages.`,
    'Remove',
  ] as const;
}
