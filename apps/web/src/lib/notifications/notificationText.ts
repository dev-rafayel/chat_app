import type { AppNotification } from '@chat/shared';

// What happened, after the person's name: "Ann sent you a message".
// One place for the wording, so Activity and the pop-up say the same thing.
export function notificationAction(n: AppNotification): string {
  switch (n.type) {
    case 'dm_received':
      return 'sent you a message';
    case 'mention':
      return 'mentioned you';
    case 'reaction':
      // the union type: here TypeScript knows emoji is a string
      return `reacted ${n.emoji} to your message`;
    default: {
      // a new type in the shared union is a type error here until handled
      const unhandled: never = n;
      return unhandled;
    }
  }
}
