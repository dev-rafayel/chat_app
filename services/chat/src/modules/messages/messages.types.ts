import type { z } from 'zod';
import type { ChatMessage } from '@chat/shared';
import type { Message } from '../../db/schema.js';
import type {
  deleteMessageRequestSchema,
  historyRequestSchema,
  searchRequestSchema,
} from './messages.schemas.js';
import type { MessageReaction } from '@chat/shared';

// GET /conversations/:conversationId/messages
export type ConversationParams = { conversationId: string };
export type HistoryQuery = z.infer<typeof historyRequestSchema>['query'];
export type SearchQuery = z.infer<typeof searchRequestSchema>['query'];
export type DeleteQuery = z.infer<typeof deleteMessageRequestSchema>['query'];

// PATCH /messages/:messageId
export type MessageParams = { messageId: string };

// saveMessage(): the row, whether it's new (false = a retry), and who to
// deliver it to (everyone in the chat but the author; [] for a retry)
export type SaveMessageResult = {
  message: Message;
  created: boolean;
  recipientIds: string[];
};

// sendMessage(): the same, in the API shape
export type SendMessageResult = { message: ChatMessage; created: boolean };

// The message fields reacting needs: its chat, and for the notification
// event its author and text (see reactionSetEvent)
export type ReactableMessage = Pick<
  Message,
  'id' | 'conversationId' | 'authorId' | 'body'
>;

// What the routes return: the list after the change, and whether anything
// changed (the router logs it; nothing is announced when nothing changed)
export type ReactionResult = {
  conversationId: string;
  reactions: MessageReaction[];
  changed: boolean;
};
