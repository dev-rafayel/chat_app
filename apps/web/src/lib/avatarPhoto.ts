import {
  AVATAR_PICK_MAX_BYTES,
  AVATAR_PICK_TOO_BIG,
  AVATAR_PICK_UNREADABLE,
  AVATAR_UPLOAD_PX,
  AVATAR_UPLOAD_QUALITY,
} from '@/constants';

// the picked file can't be used: its message is meant for the user
export class PhotoPickError extends Error {}

function toBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob | null> {
  return new Promise((resolve) =>
    canvas.toBlob(resolve, type, AVATAR_UPLOAD_QUALITY),
  );
}

// The picked file -> a square photo, at most 512×512 (the middle of the
// image, like a phone's profile photo). A 5 MB camera photo becomes ~50 KB,
// and the metadata (location, camera) is gone because only pixels are
// copied. Throws a PhotoPickError with a message to show
export async function squarePhoto(file: File): Promise<Blob> {
  if (file.size > AVATAR_PICK_MAX_BYTES)
    throw new PhotoPickError(AVATAR_PICK_TOO_BIG);

  let image: ImageBitmap;
  try {
    // honors the photo's rotation (EXIF), so a phone picture isn't sideways
    image = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new PhotoPickError(AVATAR_PICK_UNREADABLE); // not an image, or a format the browser can't open
  }

  const side = Math.min(image.width, image.height);
  const out = Math.min(side, AVATAR_UPLOAD_PX);
  const canvas = document.createElement('canvas');
  canvas.width = out;
  canvas.height = out;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new PhotoPickError(AVATAR_PICK_UNREADABLE);
  ctx.drawImage(
    image,
    (image.width - side) / 2, // the centered square
    (image.height - side) / 2,
    side,
    side,
    0,
    0,
    out,
    out,
  );
  image.close();

  // WebP is the smallest; a browser that can't make WebP (older Safari)
  // gives back a PNG instead, so then JPEG
  const webp = await toBlob(canvas, 'image/webp');
  if (webp?.type === 'image/webp') return webp;
  const jpeg = await toBlob(canvas, 'image/jpeg');
  if (!jpeg) throw new PhotoPickError(AVATAR_PICK_UNREADABLE);
  return jpeg;
}
