import type { z } from 'zod';
import type { ChatMessage } from '@chat/shared';
import type { Message } from '../../db/schema.js';
import type { historyRequestSchema } from './messages.schemas.js';

// GET /conversations/:conversationId/messages
export type ConversationParams = { conversationId: string };
export type HistoryQuery = z.infer<typeof historyRequestSchema>['query'];

// PATCH /messages/:messageId
export type MessageParams = { messageId: string };

// saveMessage(): the row, and whether it's new (false = a retry)
export type SaveMessageResult = { message: Message; created: boolean };

// sendMessage(): the same, in the API shape
export type SendMessageResult = { message: ChatMessage; created: boolean };

// The message fields reacting needs: its chat, and for the notification
// event its author and text (see reactionSetEvent)
export type ReactableMessage = Pick<
  Message,
  'id' | 'conversationId' | 'authorId' | 'body'
>;
