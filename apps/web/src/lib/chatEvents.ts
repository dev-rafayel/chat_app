import type { AppNotification, ServerEvent } from '@chat/shared';
import type { useChat } from './hooks/conversation/useChat';
import type { useConversations } from './hooks/sidebar/useConversations';
import type { useNotifications } from './hooks/activity/useNotifications';
import type { usePins } from './hooks/conversation/usePins';
import type { usePresence } from './hooks/realtime/usePresence';
import type { useTyping } from './hooks/conversation/useTyping';
import { logger } from './logger';
import { notificationAction } from './notificationText';
import { showPopup } from './systemNotification';
import { readDeviceSettings } from './deviceSettings';
import { playNotificationSound } from './notificationSound';
import type { useNotificationSettings } from './hooks/settings/useNotificationSettings';
import { nameOf } from './users';
import type { SearchUser } from './types';

// What the socket handler needs from the page: the current situation, plus
// the functions of each hook that an event updates. Picked one by one, so
// it's visible exactly what live events can change.
export type ChatEventContext = {
  myId: string | undefined;
  openConversationId: string | undefined; // the chat on the right, if saved
  chatOnScreen: boolean; // tab visible and not covered by the profile
  pageVisible: boolean; // tab visible at all
  chat: Pick<
    ReturnType<typeof useChat>,
    'receive' | 'applyEdit' | 'applyReactions' | 'close' | 'forget'
  > & {
    // a deleted message (the page also leaves edit mode if it was being edited)
    onDeleted: (messageId: string) => void;
  };
  conversations: Pick<
    ReturnType<typeof useConversations>,
    | 'onMessage'
    | 'onMessageUpdated'
    | 'onMessageDeleted'
    | 'onRead'
    | 'onCreated'
    | 'onMemberLeft'
    | 'onRenamed'
    | 'onPhotoChanged'
    | 'onAdminChanged'
    | 'onAdminDismissed'
    | 'onMuted'
  >;
  pins: Pick<
    ReturnType<typeof usePins>,
    'onPinned' | 'onUnpinned' | 'onEdited' | 'onDeleted'
  >;
  typing: Pick<ReturnType<typeof useTyping>, 'onTyping' | 'clear'>;
  presence: Pick<ReturnType<typeof usePresence>, 'onPresence'>;
  notifications: Pick<
    ReturnType<typeof useNotifications>,
    'onNew' | 'onRemoved' | 'onReadElsewhere' | 'onChatRead'
  >;
  notificationSettings: Pick<
    ReturnType<typeof useNotificationSettings>,
    'onChanged'
  >;
  // a group (true) or a direct chat, from the chat list: which device
  // settings (sound) apply
  isGroupChat: (conversationId: string) => boolean;
  actorOf: (actorId: string) => SearchUser | null;
  openNotification: (n: AppNotification) => void;
};

// One live event from ws-gateway: route it to every part of the page it
// affects. A plain function, not a hook: it calls no hooks itself, it only
// uses the functions the hooks gave the page.
export function handleChatEvent(e: ServerEvent, ctx: ChatEventContext) {
  // debug: every live event (typing is skipped: one every few seconds)
  if (e.type !== 'typing') logger.debug('socket event', { type: e.type });

  switch (e.type) {
    case 'message.new': {
      ctx.chat.forget(e.message.conversationId); // its prefetched page is old now
      ctx.chat.receive(e.message);
      const lookingAtIt =
        ctx.chatOnScreen && e.message.conversationId === ctx.openConversationId;
      // unread +1 only for someone else's message you're not looking at
      ctx.conversations.onMessage(
        e.message,
        e.message.authorId !== ctx.myId && !lookingAtIt,
      );
      // they sent it: stopped typing (in that chat)
      ctx.typing.clear(e.message.conversationId, e.message.authorId);
      return;
    }

    case 'message.updated':
      ctx.chat.forget(e.message.conversationId);
      ctx.chat.applyEdit(e.message);
      ctx.conversations.onMessageUpdated(e.message);
      ctx.pins.onEdited(e.message); // a pinned one shows the new text
      return;

    case 'message.deleted':
      ctx.chat.forget(e.conversationId);
      ctx.chat.onDeleted(e.messageId);
      ctx.conversations.onMessageDeleted(e.conversationId, e.messageId);
      ctx.pins.onDeleted(e.conversationId, e.messageId); // its pin is gone
      return;

    // pins of the open chat (the "pinned" line comes as message.new)
    case 'message.pinned':
      ctx.pins.onPinned(e.conversationId, e.pin);
      return;

    case 'message.unpinned':
      ctx.pins.onUnpinned(e.conversationId, e.messageId);
      return;

    case 'message.reactions':
      ctx.chat.forget(e.conversationId);
      // only the open chat shows reactions; other chats load them with history
      if (e.conversationId === ctx.openConversationId) {
        ctx.chat.applyReactions(e.messageId, e.reactions);
      }
      return;

    case 'typing':
      ctx.typing.onTyping(e.conversationId, e.fromUserId);
      return;

    case 'presence':
      ctx.presence.onPresence(e.userId, e.online, e.lastSeenAt);
      return;

    case 'conversation.created':
      // you were added to a group: it shows in the chat list
      ctx.conversations.onCreated();
      return;

    case 'conversation.members_added':
      // new people in a group you're in: fetch the list again (their names)
      ctx.conversations.onCreated();
      return;

    case 'conversation.admin_changed':
      ctx.conversations.onAdminChanged(e.conversationId, e.userId);
      return;

    case 'conversation.admin_dismissed':
      ctx.conversations.onAdminDismissed(e.conversationId, e.userId);
      return;

    case 'conversation.renamed':
      ctx.conversations.onRenamed(e.conversationId, e.title);
      return;

    case 'conversation.photo_changed':
      ctx.conversations.onPhotoChanged(e.conversationId, e.avatarUrl);
      return;

    case 'conversation.member_left':
      if (!ctx.myId) return;
      ctx.conversations.onMemberLeft(
        e.conversationId,
        e.userId,
        ctx.myId,
        e.removed,
      );
      // you left (maybe in another tab): close it if it's open here. Removed
      // by the admin: it stays open, read-only (the list says so once it's
      // fetched again)
      if (e.userId === ctx.myId && !e.removed) ctx.chat.close(e.conversationId);
      return;

    // Settings → Notifications changed in another tab
    case 'notification.settings':
      ctx.notificationSettings.onChanged(e.settings);
      return;

    // you muted / unmuted a chat in another tab
    case 'conversation.muted':
      ctx.conversations.onMuted(e.conversationId, e.muted);
      return;

    case 'conversation.read':
      ctx.conversations.onRead(e.conversationId, e.messageId);
      return;

    case 'notification.new': {
      // the Activity badge always counts it; the pop-up only when you're
      // not looking at this tab
      ctx.notifications.onNew(e.notification);
      const n = e.notification;
      const device = readDeviceSettings(); // this browser's settings
      const looking = ctx.pageVisible && document.hasFocus();

      // the sound: not for the chat you're reading right now
      const reading =
        looking &&
        ctx.chatOnScreen &&
        ctx.openConversationId === n.conversationId;
      const group = ctx.isGroupChat(n.conversationId);
      if (!reading && (group ? device.groupSound : device.directSound)) {
        playNotificationSound();
      }
      if (looking) return;

      const actor = ctx.actorOf(n.actorId);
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
        onClick: () => ctx.openNotification(n),
      });
      return;
    }

    case 'notification.removed':
      ctx.notifications.onRemoved(e.notificationId, e.wasUnread);
      return;

    case 'notification.read':
      ctx.notifications.onReadElsewhere(e.upTo, e.unreadCount);
      return;

    case 'notification.chat_read':
      ctx.notifications.onChatRead(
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

// "reacted ❤️ to…" -> "Reacted ❤️ to…" (a pop-up body starts a sentence)
function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
