import { createAuthenticate } from '@chat/shared/http';
import { env } from '../config/env.js';

// the shared middleware, configured with this service's secret
export const authenticate = createAuthenticate(env.JWT_ACCESS_SECRET);
