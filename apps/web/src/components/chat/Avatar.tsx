import { AVATAR_SIZE_CLASSES } from '@/constants';
import type { AvatarProps } from './types';

// a purple circle with the first letter of the name
export function Avatar({ name, size }: AvatarProps) {
  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-full bg-indigo-600 font-semibold text-white ${AVATAR_SIZE_CLASSES[size]}`}
    >
      {/* [...name]: split by character, so an emoji isn't cut in half */}
      {[...name][0]?.toUpperCase()}
    </div>
  );
}
