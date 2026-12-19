'use client';

import {
  addGroupMembers,
  dismissGroupAdmin,
  leaveGroup,
  makeGroupAdmin,
  removeGroupMember,
  removeGroupPhoto,
  renameGroup,
  uploadGroupPhoto,
} from '@/lib/api';
import { squarePhoto } from '@/lib/avatar/avatarPhoto';
import { errorContext, logger } from '@/lib/logger';
import { DELETE_REMOVED_GROUP_CONFIRM_TEXT } from '@/constants';
import type { useConversations } from '@/lib/hooks/sidebar/useConversations';

type ListUpdates = Pick<
  ReturnType<typeof useConversations>,
  | 'onCreated'
  | 'onMemberLeft'
  | 'onRenamed'
  | 'onPhotoChanged'
  | 'onAdminChanged'
  | 'onAdminDismissed'
>;

// What an admin (or any member) can do to a group: the server call, then
// the same change to the chat list right away. The socket event does it
// too a moment later; doing it now feels instant. The ones for the group
// info dialog throw on failure (it shows the error); deleteRemovedGroup
// only logs (it has no place to show one)
export function useGroupActions(
  accessToken: string | null,
  myId: string | undefined,
  list: ListUpdates,
  // the chat is gone from your list: close it, and its info dialog
  onGone: (conversationId: string) => void,
) {
  // you left (or deleted a group you were removed from)
  function gone(conversationId: string) {
    if (!myId) return;
    list.onMemberLeft(conversationId, myId, myId, false);
    onGone(conversationId);
  }

  // the handlers GroupInfoModal needs, for one group
  function forGroup(groupId: string) {
    const token = accessToken ?? '';
    return {
      onAddMembers: async (userIds: string[]) => {
        await addGroupMembers(token, groupId, userIds);
        list.onCreated(); // the list again: new members' names and count
      },
      onRemoveMember: async (userId: string) => {
        await removeGroupMember(token, groupId, userId);
        list.onCreated();
      },
      onMakeAdmin: async (userId: string) => {
        await makeGroupAdmin(token, groupId, userId);
        list.onAdminChanged(groupId, userId);
      },
      onDismissAdmin: async (userId: string) => {
        await dismissGroupAdmin(token, groupId, userId);
        list.onAdminDismissed(groupId, userId);
      },
      onRename: async (title: string) => {
        await renameGroup(token, groupId, title);
        list.onRenamed(groupId, title);
      },
      onChangePhoto: async (file: File) => {
        const { conversation } = await uploadGroupPhoto(
          token,
          groupId,
          await squarePhoto(file),
        );
        if (conversation.type === 'group')
          list.onPhotoChanged(groupId, conversation.avatarUrl);
      },
      onRemovePhoto: async () => {
        await removeGroupPhoto(token, groupId);
        list.onPhotoChanged(groupId, null);
      },
      onLeave: async () => {
        await leaveGroup(token, groupId);
        gone(groupId);
      },
    };
  }

  // a group you were removed from: "Delete chat" takes it out of your list
  // (the server only deletes your own row; nobody else is told)
  async function deleteRemovedGroup(conversationId: string) {
    if (!accessToken || !myId) return;
    if (!window.confirm(DELETE_REMOVED_GROUP_CONFIRM_TEXT)) return;
    try {
      await leaveGroup(accessToken, conversationId);
      gone(conversationId);
    } catch (err) {
      logger.warn('delete chat failed', {
        conversationId,
        ...errorContext(err),
      });
    }
  }

  return { forGroup, deleteRemovedGroup };
}
