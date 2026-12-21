import { AVATAR_COLORS } from './constants';

// The same id always gives the same color: a simple string hash
// (h * 31 + char), kept a 32-bit int by `| 0`, then picks one of the colors.
export function avatarColor(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length];
}
