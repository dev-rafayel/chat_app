// Constants used only by the settings components

export const REMOVE_AVATAR_CONFIRM_TEXTS = [
  'Remove profile photo?',
  'People will see your initial instead.',
  'Remove',
] as const;

// Settings tab
export const PROFILE_LOADING_TEXT = '…'; // in a row until GET /auth/me answers

export const NOT_SET_TEXT = 'Not set'; // display name / phone not chosen

// "Joined": e.g. "December 6, 2026" (in the viewer's language)
export const JOINED_DATE_FORMAT: Intl.DateTimeFormatOptions = {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
};

// Settings → Privacy
export const SHOW_ONLINE_LABEL = "Show when I'm online"; // also the switch's label

export const SHOW_ONLINE_HINT =
  'Off: nobody sees the green dot or "online" for you.';

// Settings → Privacy → Groups (the question is also the radio group's name)
export const GROUP_ADD_LABEL = 'Who can add me to groups';

export const GROUP_ADD_OPTIONS = [
  { value: 'everyone', label: 'Everyone' },
  { value: 'contacts', label: "People I've chatted with" },
  { value: 'nobody', label: 'Nobody' },
] as const;

// Settings → Profile → Birthday's pickers. Month names in the viewer's
// language: "January" … (noon UTC of the 1st: the same day everywhere)
export const BIRTHDAY_MONTHS = Array.from({ length: 12 }, (_, i) =>
  new Date(Date.UTC(2000, i, 1, 12)).toLocaleDateString(undefined, {
    month: 'long',
    timeZone: 'UTC',
  }),
);

// the oldest year the picker offers (the server allows the same)
export const BIRTH_YEAR_MIN = 1900;
const THIS_YEAR = new Date().getFullYear();
// newest first, like Telegram's picker
export const BIRTHDAY_YEARS = Array.from(
  { length: THIS_YEAR - BIRTH_YEAR_MIN + 1 },
  (_, i) => THIS_YEAR - i,
);

// the day / month / year <select>s
export const BIRTHDAY_SELECT_CLASS =
  'rounded-md border border-line bg-surface px-2 py-1.5 text-sm text-fg';

// Settings → Privacy → Phone number / Birthday: the section title, and
// the question (also the radio group's name)
export const VISIBILITY_SETTINGS = {
  phoneVisibility: {
    title: 'Phone number',
    label: 'Who can see my phone number',
  },
  birthdayVisibility: { title: 'Birthday', label: 'Who can see my birthday' },
} as const;

export const VISIBILITY_OPTIONS = [
  { value: 'everyone', label: 'Everyone' },
  { value: 'nobody', label: 'Nobody' },
] as const;

export const NO_BLOCKED_TEXT = 'Nobody blocked. Open a chat to block someone.';

// Settings → Account → Change password
export const PASSWORDS_DONT_MATCH_TEXT = 'Passwords do not match';

export const PASSWORD_CHANGED_TEXT =
  'Password changed. Other devices were logged out.';

// Settings → Account → Delete account
export const DELETE_ACCOUNT_WARNING =
  "Your account will be deleted and you'll be logged out everywhere. Your messages will show as unavailable to others, and you'll leave all your groups.";
