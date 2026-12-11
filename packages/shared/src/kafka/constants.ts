// Kafka topic for message facts. Producer: chat. Key: conversationId,
// so one chat's events stay in one partition, in order.
export const CHAT_MESSAGES_TOPIC = 'chat.messages';

// Max length of the message text copied into an event (characters).
export const EVENT_PREVIEW_MAX = 100;
