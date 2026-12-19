import { randomBytes } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import express from 'express';
import { AppError } from './AppError.js';
import type { Extension } from './types.js';
import {
  PNG_SIGNATURE,
  IMAGE_FILE_NAME,
  IMAGE_WRONG_TYPE,
  IMAGE_UPLOAD_TYPES,
  IMAGE_UPLOAD_MAX_BYTES,
  IMAGE_CACHE_MAX_AGE,
} from './constants.js';

// What the file really is, from its first bytes. The Content-Type header is
// only what the sender claims. Anything else (SVG with scripts, HTML, a
// PDF) is refused
export function imageExtension(data: Buffer): Extension | null {
  if (data.length < 12) return null;
  if (data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return 'jpg';
  if (data.subarray(0, 8).equals(PNG_SIGNATURE)) return 'png';
  if (
    data.toString('ascii', 0, 4) === 'RIFF' &&
    data.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

// A folder of photos, served at `urlPrefix` (e.g. /auth/avatars/). On a real
// server this would be object storage (S3); a folder is enough to learn the
// flow. The DB keeps the URL; the caller decides who may change it
export function createImageStore({
  dir,
  urlPrefix,
  onRemoveError,
}: {
  dir: string;
  urlPrefix: string; // ends with /
  onRemoveError: (err: unknown, file: string) => void; // e.g. log it
}) {
  // the file behind a URL we gave out, or null if it isn't one of ours
  function fileOf(url: string | null): string | null {
    if (!url?.startsWith(urlPrefix)) return null;
    const name = url.slice(urlPrefix.length);
    return IMAGE_FILE_NAME.test(name) ? path.join(dir, name) : null;
  }

  return {
    // the request body (express.raw) -> saved file -> its URL. 415 if the
    // bytes aren't a JPEG / PNG / WebP
    async save(ownerId: string, data: unknown): Promise<string> {
      const ext = Buffer.isBuffer(data) ? imageExtension(data) : null;
      if (!ext) throw new AppError(IMAGE_WRONG_TYPE, 415);
      const name = `${ownerId}-${randomBytes(8).toString('hex')}.${ext}`;
      await mkdir(dir, { recursive: true });
      await writeFile(path.join(dir, name), data as Buffer);
      return urlPrefix + name;
    },

    // best effort: a file left behind wastes disk, it doesn't break anything
    async remove(url: string | null): Promise<void> {
      const file = fileOf(url);
      if (!file) return;
      try {
        await unlink(file);
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
          onRemoveError(err, path.basename(file));
        }
      }
    },

    // the upload body: only for an image Content-Type, at most 2 MB (413)
    readBody: express.raw({
      type: IMAGE_UPLOAD_TYPES,
      limit: IMAGE_UPLOAD_MAX_BYTES,
    }),

    // GET <urlPrefix><file>: no token, an <img> can't send one. The names
    // are random, so nobody can list or guess them. nosniff: the browser
    // must use the type from the extension, never guess "this is HTML"
    serve: express.static(dir, {
      maxAge: IMAGE_CACHE_MAX_AGE,
      immutable: true,
      index: false,
      dotfiles: 'deny',
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Content-Security-Policy', "default-src 'none'");
      },
    }),
  };
}
