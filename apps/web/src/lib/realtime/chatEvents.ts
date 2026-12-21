import type { ServerEvent } from '@chat/shared';
import { logger } from '../logger';
import { notificationAction } from '../notifications/notificationText';
import { showPopup } from '../notifications/systemNotification';
import { readDeviceSettings } from '../notifications/deviceSettings';
import { playNotificationSound } from '../notifications/notificationSound';
import { nameOf } from '../users';
import * as chat from '../stores/chat';
import * as conversations from '../stores/conversations';
import { isGroupChat } from '../conversations/chatList';
import { chatCleared } from '../conversations/deleteChat';
import {
  openNotification,
  rightPanelOf,
  setEditing,
  useNavigation,
} from '../stores/navigation';
import { onPresence } from '../stores/presence';
import { clearTyping, onTyping } from '../stores/typing';
import { getMyId } from '../session';
import * as notifications from '../stores/notifications';
import { onSettingsChanged } from '../stores/notificationSettings';
import { onPinEdited, onPinned, onUnpinned } from '../stores/pins';

// One live event from ws-gateway: route it to every part of the page it
// affects. A plain function, not a hook: it calls no hooks itself, it only
// calls the stores (lib/stores).
export function handleChatEvent(e: ServerEvent) {
  const myId = getMyId();
  // debug: every live event (typing is skipped: one every few seconds)
  if (e.type !== 'typing') logger.debug('socket event', { type: e.type });

  switch (e.type) {
    case 'message.new': {
      chat.forget(e.message.conversationId); // its prefetched page is old now
      chat.receive(e.message);
      const lookingAtIt =
        chatOnScreen() && e.message.conversationId === openId();
      // unread +1 only for someone else's message you're not looking at
      conversations.onMessage(
        e.message,
        e.message.authorId !== myId && !lookingAtIt,
      );
      // they sent it: stopped typing (in that chat)
      clearTyping(e.message.conversationId, e.message.authorId);
      return;
    }

    case 'message.updated':
      chat.forget(e.message.conversationId);
      chat.applyEdit(e.message);
      conversations.onMessageUpdated(e.message);
      onPinEdited(e.message); // a pinned one shows the new text
      return;

    case 'message.deleted':
      chat.forget(e.conversationId);
      // deleting the message being edited: leave edit mode first
      if (useNavigation.getState().editing?.id === e.messageId)
        setEditing(null);
      chat.applyDelete(e.messageId);
      conversations.onMessageDeleted(e.conversationId, e.messageId);
      onUnpinned(e.conversationId, e.messageId); // its pin is gone
      return;

    // pins of the open chat (the "pinned" line comes as message.new)
    case 'message.pinned':
      onPinned(e.conversationId, e.pin);
      return;

    case 'message.unpinned':
      onUnpinned(e.conversationId, e.messageId);
      return;

    case 'message.reactions':
      chat.forget(e.conversationId);
      // only the open chat shows reactions; other chats load them with history
      if (e.conversationId === openId()) {
        chat.applyReactions(e.messageId, e.reactions);
      }
      return;

    case 'typing':
      onTyping(e.conversationId, e.fromUserId);
      return;

    case 'presence':
      onPresence(e.userId, e.online, e.lastSeenAt);
      return;

    case 'conversation.created':
      // you were added to a group: it shows in the chat list
      conversations.refreshConversations();
      return;

    case 'conversation.members_added':
      // new people in a group you're in: fetch the list again (their names)
      conversations.refreshConversations();
      return;

    case 'conversation.admin_changed':
      conversations.onAdminChanged(e.conversationId, e.userId);
      return;

    case 'conversation.admin_dismissed':
      conversations.onAdminDismissed(e.conversationId, e.userId);
      return;

    case 'conversation.renamed':
      conversations.onRenamed(e.conversationId, e.title);
      return;

    case 'conversation.settings_changed':
      conversations.onGroupSettingsChanged(
        e.conversationId,
        e.onlyAdminsSend,
        e.onlyAdminsAdd,
      );
      return;

    case 'conversation.photo_changed':
      conversations.onPhotoChanged(e.conversationId, e.avatarUrl);
      return;

    case 'conversation.member_left':
      if (!myId) return;
      conversations.onMemberLeft(e.conversationId, e.userId, myId, e.removed);
      // you left (maybe in another tab): close it if it's open here. Removed
      // by the admin: it stays open, read-only (the list says so once it's
      // fetched again)
      if (e.userId === myId && !e.removed) chat.close(e.conversationId);
      return;

    // Settings → Notifications changed in another tab
    case 'notification.settings':
      onSettingsChanged(e.settings);
      return;

    // you pinned / unpinned a chat (here or in another tab)
    case 'conversation.pinned':
      conversations.onPinned(e.conversationId, e.pinnedAt);
      return;
    // you muted / unmuted a chat in another tab
    case 'conversation.muted':
      conversations.onMuted(e.conversationId, e.muted);
      return;

    // you deleted a direct chat in another tab
    case 'conversation.cleared':
      chatCleared(e.conversationId);
      return;

    case 'conversation.read':
      conversations.onRead(e.conversationId, e.messageId);
      return;

    case 'notification.new': {
      // the Activity badge always counts it; the pop-up only when you're
      // not looking at this tab
      notifications.onNew(e.notification);
      const n = e.notification;
      const device = readDeviceSettings(); // this browser's settings
      const looking = pageVisible() && document.hasFocus();

      // the sound: not for the chat you're reading right now
      const reading =
        looking && chatOnScreen() && openId() === n.conversationId;
      const group = isGroupChat(
        conversations.useConversationsStore.getState().items,
        n.conversationId,
      );
      if (!reading && (group ? device.groupSound : device.directSound)) {
        playNotificationSound();
      }
      if (looking) return;

      const actor =
        conversations.useConversationsStore.getState().people.get(n.actorId) ??
        null;
      // a message shows its text; a reaction says what happened, then quotes
      // the message it was on. Show preview off: no text from the message
      const action = capitalize(notificationAction(n));
      showPopup({
        title: actor ? nameOf(actor) : 'New activity',
        body: device.showPreview
          ? n.type === 'reaction'
            ? `${action}: "${n.preview}"`
            : n.preview
          : n.type === 'dm_received'
            ? 'New message'
            : action,
        tag: n.id,
        onClick: () => openNotification(n),
      });
      return;
    }

    case 'notification.removed':
      notifications.onRemoved(e.notificationId, e.wasUnread);
      return;

    case 'notification.read':
      notifications.onReadElsewhere(e.upTo, e.unreadCount);
      return;

    case 'notification.chat_read':
      notifications.onChatRead(
        e.conversationId,
        e.upToMessageId,
        e.unreadCount,
      );
      return;

    case 'error':
      // the gateway refused something we sent (e.g. a malformed event)
      logger.warn('socket error event', { code: e.code });
      return;

    default: {
      // a new ServerEvent type in @chat/shared without a case here
      // stops this line compiling
      const unhandled: never = e;
      return unhandled;
    }
  }
}

// the browser tab is visible; and the open chat with it (no Settings panel
// covering it)
const pageVisible = () => document.visibilityState === 'visible';
const chatOnScreen = () =>
  pageVisible() && !rightPanelOf(useNavigation.getState());
// the open chat, if it's saved
const openId = () => chat.useChatStore.getState().active?.conversation?.id;

// "reacted ❤️ to…" -> "Reacted ❤️ to…" (a pop-up body starts a sentence)
function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
