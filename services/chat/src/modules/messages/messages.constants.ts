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
export const REMOVED_FROM_GROUP = "You're no longer a member of this group";
// sending to (or from) an account that was deleted
export const ACCOUNT_DELETED = 'This account was deleted';

// a reaction: exactly one emoji (a flag, a skin tone or a ZWJ family counts as one)
export const SINGLE_EMOJI = /^\p{RGI_Emoji}$/v;
