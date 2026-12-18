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
  | { type: 'deleted'; messageId: string }
  // after a reconnect: the newest page again, to pick up what was missed.
  // replace: the page doesn't reach what's on screen (more than a page was
  // missed), so it replaces the saved messages instead of merging
  | { type: 'caughtUp'; messages: ChatMessage[]; replace: boolean };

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

    case 'edited': {
      // only replaces, never adds: an edit of a message that isn't on
      // screen (another chat, not loaded yet) changes nothing.
      // Replies quoting it show the new text too
      const { message } = action;
      return state.map((m) => {
        if (m.id === message.id) return fromServer(message, m);
        if (m.replyTo?.id === message.id && !m.replyTo.deleted) {
          return { ...m, replyTo: { ...m.replyTo, body: message.body } };
        }
        return m;
      });
    }

    case 'reactionsChanged':
      return state.map((m) =>
        m.id === action.messageId ? { ...m, reactions: action.reactions } : m,
      );

    case 'deleted':
      // gone; replies quoting it stay, and say it was deleted
      return state.flatMap((m) =>
        m.id === action.messageId
          ? []
          : m.replyTo?.id === action.messageId
            ? [{ ...m, replyTo: { id: action.messageId, deleted: true } }]
            : [m],
      );

    case 'caughtUp':
      return action.replace
        ? [
            ...action.messages.map(toUiMessage),
            ...unsent(state, action.messages),
          ]
        : mergeNewest(state, action.messages);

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

// Does the newest page connect to what's on screen, so merging leaves no
// hole? Yes if it reaches the chat's start (complete), or its oldest message
// is one we already have.
export function pageConnects(
  state: UiMessage[],
  page: ChatMessage[],
  complete: boolean,
): boolean {
  if (complete) return true;
  const oldest = page[0]?.id;
  return !!oldest && state.some((m) => m.id === oldest);
}

// Bubbles the server doesn't have yet (sending / failed), unless the page
// shows it saved them after all
function unsent(state: UiMessage[], page: ChatMessage[]): UiMessage[] {
  const saved = new Set(page.map((m) => m.clientMsgId));
  return state.filter((m) => !m.id && !saved.has(m.clientMsgId));
}

// The newest page merged into what's on screen (it connects: pageConnects).
// Within the page's range the page is the truth:
// - in both: the page's copy (edits and reactions that were missed)
// - only on screen: deleted while we were away, dropped
// - only in the page: new, added in order
// Older messages (above the page) and unsent bubbles stay as they are.
function mergeNewest(state: UiMessage[], page: ChatMessage[]): UiMessage[] {
  const fresh = new Map(page.map((m) => [m.clientMsgId, m]));
  // ULIDs sort by time: "id >= oldest" = inside the page's range. An empty
  // page (it reaches the start): every saved message is in range
  const oldest = page[0]?.id ?? '';

  const saved: UiMessage[] = [];
  const pending: UiMessage[] = [];
  for (const m of state) {
    const copy = fresh.get(m.clientMsgId);
    if (copy) {
      saved.push(fromServer(copy, m));
      fresh.delete(m.clientMsgId);
    } else if (!m.id) {
      pending.push(m); // not saved yet: still on its way
    } else if (m.id < oldest) {
      saved.push(m); // older than the page: nothing to compare with
    }
    // else: in the page's range but not in it = deleted
  }

  const added = [...fresh.values()].map(toUiMessage);
  const ordered = [...saved, ...added].sort((a, b) =>
    a.id! < b.id! ? -1 : a.id! > b.id! ? 1 : 0,
  );
  return [...ordered, ...pending];
}
