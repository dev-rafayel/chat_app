// Constants used only by the groups module

export const CANNOT_LEAVE_DIRECT = 'Only a group can be left';
// a block either way between you and someone you put in a group. It
// doesn't say who or which way: that would tell you someone blocked you
export const CANNOT_ADD_BLOCKED = "Some of these people can't be added";
export const ALREADY_ADMIN = "You're already an admin";
// you can't dismiss yourself: a group must keep an admin (leave instead)
export const CANNOT_DISMISS_SELF = "You can't dismiss yourself as admin";
export const NOT_A_GROUP = 'Only a group has members to manage';
export const ONLY_GROUP_ADMIN = 'Only group admins can do this';
export const CANNOT_REMOVE_SELF = 'To remove yourself, leave the group';
export const NOT_A_MEMBER = 'Not a member of this group';
export const GROUP_FULL = 'The group is full';
// a member writing in a group where only admins can (see group settings)
export const ONLY_ADMINS_SEND = 'Only admins can send messages in this group';
