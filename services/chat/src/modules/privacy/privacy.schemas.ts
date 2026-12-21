import { privacySettingsSchema } from '@chat/shared';
import { z } from 'zod';

export const updatePrivacySchema = z.object({
  body: privacySettingsSchema,
});
