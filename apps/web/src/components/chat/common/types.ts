// Types used only by the common components
import type { ConversationItem, SearchUser } from '@/lib/types';

// a person's "Contact info", in place of the open chat
export type ContactInfoProps = {
  person: SearchUser;
  status: string; // online / last seen … / @username if unknown
  online: boolean; // the green dot on the photo
  // your direct chat with them, as the list has it (Mute, Delete chat);
  // null: you haven't chatted yet
  item: ConversationItem | null;
  onMessage: () => void; // Message: open your chat with them
  onClose: () => void; // ← back to the chat (or the group info)
};

// Message / More in a contact info
export type ContactActionsProps = Pick<
  ContactInfoProps,
  'person' | 'item' | 'onMessage'
> & {
  // the More menu or a confirm dialog opened (true) / closed (false)
  onOverlayChange: (open: boolean) => void;
};

// one detail in it: "Phone" over "+374 91 234567"; copy: a copy button
export type ContactInfoRowProps = {
  label: string;
  value: string;
  copy?: boolean;
};

// anything with a name to show: the logged-in User or a SearchUser
export type UserLabelProps = {
  user: { displayName: string | null; username: string };
};

// avatar + name + @username (your row in Settings, a row in Favorites)
export type PersonInfoProps = {
  user: {
    id: string; // picks the avatar color
    displayName: string | null;
    username: string;
    avatarUrl?: string | null;
  };
  subtitle?: string; // under the name; @username if not given
};
