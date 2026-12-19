// Types used only by the groups components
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
  // admins only (conversation.adminIds has myId); all throw on failure
  onAddMembers: (userIds: string[]) => Promise<void>;
  onRemoveMember: (userId: string) => Promise<void>;
  onMakeAdmin: (userId: string) => Promise<void>; // one more admin
  onDismissAdmin: (userId: string) => Promise<void>; // one admin fewer
  onRename: (title: string) => Promise<void>; // admins only; throws on failure
  // admins only; throw on failure. The file is the one picked, not shrunk yet
  onChangePhoto: (file: File) => Promise<void>;
  onRemovePhoto: () => Promise<void>;
  onLeave: () => Promise<void>; // "Leave group" (after it confirms); throws on failure
  onClose: () => void; // ×, Escape, or a click outside
};
