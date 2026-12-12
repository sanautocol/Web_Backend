import multer from 'multer';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { UPLOAD_DIR } from '../config/env.js';
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
export const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (q, f, cb) =>
      cb(null, crypto.randomUUID() + (f.mimetype === 'image/png' ? '.png' : '.jpg')),
  }),
  limits: { fileSize: 5e6, files: 30 },
  fileFilter: (q, f, cb) =>
    /^image\/(png|jpeg)$/.test(f.mimetype)
      ? cb(null, true)
      : cb(Object.assign(Error('Only JPG or PNG images are allowed'), { status: 400 })),
});
// Stored paths look like /uploads/<name>; resolve them safely inside UPLOAD_DIR.
export const diskPath = (p) => {
  const f = path.join(UPLOAD_DIR, path.basename(String(p || '')));
  return f;
};
export const remove = (paths) =>
  paths.forEach((p) => fs.rm(diskPath(p), { force: true }, () => {}));
