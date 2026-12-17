import type { ChatMessage, MessageReaction } from '@chat/shared';
import { toUiMessage } from './messages';
import type { UiMessage } from './types';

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
  | { type: 'deleted'; messageId: string };

// Pure: the same list + action always gives the same new list. No API
// calls, no logging, no awaiting: useChat does those, then dispatches.
// Never changes `state` itself: always returns a new array (React compares
// by reference to know something changed).
export function messagesReducer(
  state: UiMessage[],
  action: MessagesAction,
): UiMessage[] {
  switch (action.type) {
    case 'cleared':
      return [];

    case 'historyLoaded': {
      // history first, then anything sent while the page was loading
      // (unless the page already contains it)
      const history = action.messages.map(toUiMessage);
      const inHistory = new Set(history.map((m) => m.clientMsgId));
      return [
        ...history,
        ...state.filter((m) => !inHistory.has(m.clientMsgId)),
      ];
    }

    case 'olderLoaded':
      return [...onlyNew(action.messages, state), ...state];

    case 'sending':
      return [...state, action.message];

    case 'sent':
      return replaceByClientMsgId(state, action.clientMsgId, (m) =>
        fromServer(action.message, m),
      );

    case 'failed':
      return replaceByClientMsgId(state, action.clientMsgId, (m) => ({
        ...m,
        status: action.rejected ? 'rejected' : 'failed',
      }));

    case 'retrying':
      return replaceByClientMsgId(state, action.clientMsgId, (m) => ({
        ...m,
        status: 'sending',
      }));

    case 'received': {
      const { message } = action;
      // already on screen (my own pending bubble, or a repeat): replace it
      if (state.some((m) => m.clientMsgId === message.clientMsgId)) {
        return replaceByClientMsgId(state, message.clientMsgId, (m) =>
          fromServer(message, m),
        );
      }
      return [...state, toUiMessage(message)]; // new: add at the bottom
    }

    case 'edited':
      // only replaces, never adds: an edit of a message that isn't on
      // screen (another chat, not loaded yet) changes nothing
      return state.map((m) =>
        m.id === action.message.id ? fromServer(action.message, m) : m,
      );

    case 'reactionsChanged':
      return state.map((m) =>
        m.id === action.messageId ? { ...m, reactions: action.reactions } : m,
      );

    case 'deleted':
      return state.filter((m) => m.id !== action.messageId);

    default: {
      // if a new action type is added to MessagesAction without a case
      // here, this line stops compiling
      const unhandled: never = action;
      return unhandled;
    }
  }
}

// A server copy of a message that's already on screen. The server only
// sends reactions with history pages (message.new / message.updated / POST
// don't include them), so the ones already shown are kept.
function fromServer(message: ChatMessage, onScreen: UiMessage): UiMessage {
  return {
    ...toUiMessage(message),
    reactions: message.reactions ?? onScreen.reactions,
  };
}

// replace one bubble, found by clientMsgId (a pending bubble has no id yet)
function replaceByClientMsgId(
  state: UiMessage[],
  clientMsgId: string,
  next: (m: UiMessage) => UiMessage,
): UiMessage[] {
  return state.map((m) => (m.clientMsgId === clientMsgId ? next(m) : m));
}

// server messages not already in `known` (matched by clientMsgId, which is
// how a pending bubble and its saved copy are recognised as the same message)
function onlyNew(page: ChatMessage[], known: UiMessage[]): UiMessage[] {
  const seen = new Set(known.map((m) => m.clientMsgId));
  return page.filter((m) => !seen.has(m.clientMsgId)).map(toUiMessage);
}
