import { useState } from 'react';
import type { AvatarProps } from '../types';
import { AVATAR_SIZE_CLASSES } from '@/constants';
import { AVATAR_DOT_CLASSES } from './constants';
import { avatarColor } from './avatarColor';
import { GroupIcon } from '../icons/GroupIcon';

// A round photo; without one (or if it fails to load) the first letter of
// the name, or the group icon, on a color picked from `id`. `online`: a green dot on the edge
export function Avatar({ id, name, size, src, group, online }: AvatarProps) {
  // the URL that failed: a new photo (new URL) gets tried again
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showPhoto = !!src && src !== failedSrc;

  return (
    <span className={`relative block shrink-0 ${AVATAR_SIZE_CLASSES[size]}`}>
      {showPhoto ? (
        // eslint-disable-next-line @next/next/no-img-element -- our own small file, no optimizer needed
        <img
          src={src}
          alt=""
          className="size-full rounded-full bg-fill-strong object-cover"
          onError={() => setFailedSrc(src)}
        />
      ) : (
        <span
          aria-hidden="true"
          className="flex size-full items-center justify-center rounded-full font-semibold text-white"
          style={{ backgroundColor: avatarColor(id) }}
        >
          {group ? (
            <GroupIcon className="size-1/2" />
          ) : (
            // [...name]: split by character, so an emoji isn't cut in half
            [...name][0]?.toUpperCase()
          )}
        </span>
      )}
      {online && (
        <span
          aria-label="online"
          className={`absolute right-0 bottom-0 rounded-full bg-green-500 ring-surface ${AVATAR_DOT_CLASSES[size]}`}
        />
      )}
    </span>
  );
}
