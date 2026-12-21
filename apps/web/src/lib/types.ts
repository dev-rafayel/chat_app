import type {
  Conversation,
  LastMessage,
  MessageKind,
  MessageReaction,
  ReplyPreview,
} from '@chat/shared';

// moved to shared (the chat service returns them); re-exported so the
// web's imports from '@/lib/types' keep working
export type { Conversation, LastMessage };

export type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  token?: string; // access token
};

export type User = {
  id: string;
  username: string;
  email?: string; // returned by register
  displayName: string | null; // null = not chosen yet (shows the username)
  avatarUrl: string | null;
};

// Privacy: who sees your phone number / your birthday in your contact info
export type Visibility = 'everyone' | 'nobody';
export type VisibilityField = 'phoneVisibility' | 'birthdayVisibility';

// a birthday as the server sends it: day and month, the year optional.
// All null = not set (or hidden by their Privacy)
export type BirthdayFields = {
  birthDay: number | null; // 1-31
  birthMonth: number | null; // 1-12
  birthYear: number | null; // null = no year
};
// a birthday as PATCH /auth/me takes it
export type Birthday = { day: number; month: number; year?: number };

// GET /auth/me: your own full profile (the Settings tab)
export type Profile = User &
  BirthdayFields & {
    email: string;
    phone: string | null;
    showOnline: boolean; // Privacy: others see when you're online
    phoneVisibility: Visibility; // Privacy: who sees your number
    birthdayVisibility: Visibility; // Privacy: who sees your birthday
    createdAt: string; // ISO date
  };

export type AuthResponse = {
  user: User;
  accessToken: string;
};

export type MessageResponse = {
  message: string;
};

export type ResetCodeResponse = MessageResponse & {
  resendAfterSeconds: number; // wait this long before asking for another code
};

export type SearchUser = {
  id: string;
  username: string;
  displayName: string | null; // null = not chosen yet (shows the username)
  avatarUrl: string | null;
  // their number, only if their Privacy lets everyone see it (the server
  // decides); null / missing = hidden
  phone?: string | null;
  // their birthday, only if their Privacy lets everyone see it
  birthDay?: number | null;
  birthMonth?: number | null;
  birthYear?: number | null;
  // /users/by-ids only: the account was deleted (username is '', the name
  // shows as "Deleted account")
  deleted?: boolean;
};

export type UiMessage = {
  id?: string; // the server id
  clientMsgId: string;
  // text, or a group's "X added Y" line (drawn centered, not as a bubble)
  kind: MessageKind;
  userIds?: string[]; // member_added / member_removed / admin_*: who
  body: string;
  authorId: string;
  createdAt: string;
  editedAt: string | null;
  // failed: retrying may work (e.g. network). rejected: the server refused
  // it for good (403, e.g. blocked), so no Retry
  status: 'sending' | 'sent' | 'failed' | 'rejected';
  reactions: MessageReaction[];
  replyTo?: ReplyPreview; // a reply: the quote of the message it answers
  mentionIds?: string[]; // groups: who it @mentions
  // the author deleted their account: body is "Message unavailable"
  unavailable?: true;
};
export type GroupConversation = Extract<Conversation, { type: 'group' }>;

export type ConversationItem = {
  conversation: Conversation;
  // direct: the other person (null = they were deleted). Groups: always
  // null; their members' names come from the conversations store's `people`
  user: SearchUser | null;
};

// @mentions are written as @username: usernames are unique and have no
// spaces (letters, digits, _; 3-32), so "@ann" can only mean one person

// someone a message can mention (a group member, not you)
export type Mentionable = { id: string; username: string; name: string };

// Settings → Notifications that belong to THIS device (browser), not the
// account: whether a notification plays a sound, and whether pop-ups show
// the message text. Kept in localStorage; every tab of this browser sees a
// change (the storage event)
export type DeviceSettings = {
  directSound: boolean;
  groupSound: boolean;
  showPreview: boolean; // the pop-up shows the text (off: "New message")
};
