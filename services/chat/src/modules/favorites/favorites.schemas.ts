import { uuidSchema } from '@chat/shared';
import { z } from 'zod';

// PUT / DELETE /favorites/:userId
export const favoriteUserSchema = z.object({
  params: z.object({ userId: uuidSchema }),
});
