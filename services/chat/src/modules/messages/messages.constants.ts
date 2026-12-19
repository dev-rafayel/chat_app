// history page size (?limit=)
export const HISTORY_PAGE_DEFAULT = 50;
export const HISTORY_PAGE_MAX = 100;
// search in one chat: the text typed, and how many matches come back
// (newest first). Must match MESSAGE_SEARCH_* in apps/web/src/constants.ts
export const SEARCH_QUERY_MAX = 100;
export const SEARCH_RESULTS_MAX = 50;

// error messages
export const CONVERSATION_NOT_FOUND = 'Conversation not found';
export const MESSAGE_NOT_FOUND = 'Message not found';
export const NOT_PINNED = "This message isn't pinned";
// the quoted message is gone, in another chat, or a group line
export const CANNOT_REPLY = "Can't reply to this message";
export const CLIENT_MSG_ID_REUSED = 'clientMsgId already used in another chat';
export const CANNOT_LEAVE_DIRECT = 'Only a group can be left';
export const REMOVED_FROM_GROUP = "You're no longer a member of this group";
// a block either way between you and someone you put in a group. It
// doesn't say who or which way: that would tell you someone blocked you
export const CANNOT_ADD_BLOCKED = "Some of these people can't be added";
// sending to (or from) an account that was deleted
export const ACCOUNT_DELETED = 'This account was deleted';
export const ALREADY_ADMIN = "You're already an admin";
// you can't dismiss yourself: a group must keep an admin (leave instead)
export const CANNOT_DISMISS_SELF = "You can't dismiss yourself as admin";
export const NOT_A_GROUP = 'Only a group has members to manage';
export const ONLY_GROUP_ADMIN = 'Only group admins can do this';
export const CANNOT_REMOVE_SELF = 'To remove yourself, leave the group';
export const NOT_A_MEMBER = 'Not a member of this group';
export const GROUP_FULL = 'The group is full';
