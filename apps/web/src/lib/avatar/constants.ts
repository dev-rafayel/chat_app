// Constants used only by lib/avatar

// Profile photo: cut to a square and shrunk in the browser before upload.
// Must stay under IMAGE_UPLOAD_MAX_BYTES (2 MB) in
// packages/shared/src/http/imageStore.ts
export const AVATAR_UPLOAD_PX = 512;

export const AVATAR_UPLOAD_QUALITY = 0.85;

// a bigger file isn't even opened (a phone photo is ~3-8 MB)
export const AVATAR_PICK_MAX_BYTES = 20 * 1024 * 1024;

export const AVATAR_PICK_TOO_BIG = 'Pick a photo under 20 MB';

export const AVATAR_PICK_UNREADABLE = "Couldn't read that image";
