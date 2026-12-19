// Types used only by lib/messages
import type { UiMessage } from '@/lib/types';
import type { MessageReaction, ChatMessage } from '@chat/shared';

export type ReactionChip = {
  emoji: string;
  count: number; // how many people reacted with it
  mine: boolean;
};

// Everything that can happen to the open chat's list of messages.
// An action says WHAT happened; messagesReducer decides what that means
// for the list. Named in the past tense: they're facts, not commands.
export type MessagesAction =
  // another chat was opened: start empty
  | { type: 'cleared' }
  // the newest page arrived when the chat was opened
  | { type: 'historyLoaded'; messages: ChatMessage[] }
  // an older page arrived (scrolling up)
  | { type: 'olderLoaded'; messages: ChatMessage[] }
  // I pressed send: show the bubble before the server answers
  | { type: 'sending'; message: UiMessage }
  // the server saved it
  | { type: 'sent'; clientMsgId: string; message: ChatMessage }
  // the server couldn't be reached / refused it (rejected: for good)
  | { type: 'failed'; clientMsgId: string; rejected: boolean }
  // I pressed "Retry" on a failed one
  | { type: 'retrying'; clientMsgId: string }
  // socket message.new: someone's new message, or the echo of mine
  | { type: 'received'; message: ChatMessage }
  // PATCH response or socket message.updated
  | { type: 'edited'; message: ChatMessage }
  // PUT/DELETE reaction response or socket message.reactions
  | {
      type: 'reactionsChanged';
      messageId: string;
      reactions: MessageReaction[];
    }
  // DELETE response or socket message.deleted
  | { type: 'deleted'; messageId: string }
  // after a reconnect: the newest page again, to pick up what was missed.
  // replace: the page doesn't reach what's on screen (more than a page was
  // missed), so it replaces the saved messages instead of merging
  | { type: 'caughtUp'; messages: ChatMessage[]; replace: boolean };
