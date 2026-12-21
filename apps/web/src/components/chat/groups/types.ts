// Types used only by the groups components
import type { groupActions } from '@/lib/conversations/groupActions';
import type { GroupConversation, SearchUser } from '@/lib/types';

export type NewGroupPanelProps = {
  // the people you have direct chats with: the ones you can add
  contacts: SearchUser[];
  onCreated: (conversation: GroupConversation) => void; // open it
  onClose: () => void; // ← back to the chat list
};

// find someone by phone to put in a group (New group, Add members)
export type FindByPhoneProps = {
  id: string; // the phone input's id (unique on the page)
  // people who can't be picked, and why ("That's you", "Already in the group")
  excluded: ReadonlyMap<string, string>;
  onFound: (user: SearchUser) => void; // found and allowed: add and tick them
};

// a checklist of people for a group (New group, Add members)
export type PeoplePickerProps = {
  people: SearchUser[]; // who can be picked
  picked: ReadonlySet<string>; // their ids, checked
  onToggle: (userId: string) => void;
  max: number; // no more can be checked once this many are
  emptyText: string; // shown when `people` is empty
};

// a group's info, in a dialog over the chat
export type GroupInfoModalProps = {
  conversation: GroupConversation;
  people: ReadonlyMap<string, SearchUser>; // names of the members
  myId: string; // you're listed first, marked "You"
  // the people you could add (your direct chats); members are left out here
  contacts: SearchUser[];
  onOpenUser: (userId: string) => void; // a member was clicked
  // under a member's name: online / last seen … / @username if unknown
  statusOf: (person: SearchUser) => string;
};

// runs one save in the group info dialog: "Saving…" on `what` meanwhile,
// `failText` (or the server's reason) if it fails. true = saved
export type RunSave = (
  what: string,
  action: () => Promise<void>,
  failText: string,
) => Promise<boolean>;

// what each part of the group info dialog gets from it
export type GroupInfoPartProps = {
  conversation: GroupConversation;
  isAdmin: boolean; // conversation.adminIds has you
  // you may add people: an admin, or anyone when "only admins can add" is off
  canAdd: boolean;
  busy: string | null; // what's being saved now (one thing at a time)
  run: RunSave;
  clearError: () => void; // a new attempt starts: hide the last error
  actions: ReturnType<typeof groupActions>; // the server calls; all throw
};

export type GroupProfileProps = GroupInfoPartProps;

export type GroupMembersProps = GroupInfoPartProps &
  Pick<GroupInfoModalProps, 'people' | 'myId' | 'onOpenUser' | 'statusOf'> & {
    onAdd: () => void; // "Add members" was clicked
  };

export type AddMembersProps = GroupInfoPartProps &
  Pick<GroupInfoModalProps, 'myId' | 'contacts'> & {
    onDone: () => void; // added: back to the info
    error: string | null; // the dialog's last error, shown above Add
  };

export type GroupSettingsProps = Pick<GroupInfoPartProps, 'conversation'>;
