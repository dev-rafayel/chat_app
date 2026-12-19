import { createServiceLogger } from '@chat/shared/logger';
import { env } from '../config/env.js';

export const logger = createServiceLogger('notification', env);
