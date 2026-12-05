import type { ServerEvent } from '@chat/shared';

export type DeliverMessage = {
  to: string;
  event: ServerEvent;
};
