import { uuidSchema } from '@chat/shared';
import { z } from 'zod';

// PUT / DELETE /blocks/:userId
export const blockUserSchema = z.object({
  params: z.object({ userId: uuidSchema }),
});
