// Constants of the http helpers

// Uploaded photos (profile photos in auth, group photos in chat). The web
// app sends a square it already shrank (512 px, ~50 KB); the cap only stops
// someone sending a huge file
export const IMAGE_UPLOAD_MAX_BYTES = 2 * 1024 * 1024;
export const IMAGE_UPLOAD_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const IMAGE_WRONG_TYPE = 'Send a JPEG, PNG or WebP image';
// the browser keeps a photo a year: safe, every upload gets a new file name
export const IMAGE_CACHE_MAX_AGE = '365d';
export const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);
// only names we made ourselves: <owner uuid>-<16 hex>.<ext>. Checked before
// deleting, so a strange value in the DB can't point anywhere else
export const IMAGE_FILE_NAME = /^[0-9a-f-]{36}-[0-9a-f]{16}\.(jpg|png|webp)$/;
