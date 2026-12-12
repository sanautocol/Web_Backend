import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

// Load .env when present (hosting platforms usually inject variables instead).
try {
  process.loadEnvFile?.('.env');
} catch {}

const need = ['JWT_SECRET', 'ADMIN_PASS', 'MONGO_URI'];
for (const k of need) if (!process.env[k]) throw Error(k + ' is missing from the environment');
const prod = process.env.NODE_ENV === 'production';
if (
  prod &&
  (process.env.JWT_SECRET.length < 32 || process.env.ADMIN_PASS === 'change-this-password')
)
  throw Error('Set a 32+ character JWT_SECRET and your own ADMIN_PASS');

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || path.join(ROOT, 'uploads'));
export const ASSET_DIR = path.join(ROOT, 'assets');
// Built React app: CLIENT_DIST, or the usual sibling folders.
const dists = [
  process.env.CLIENT_DIST,
  path.join(ROOT, '../client/dist'),
  path.join(ROOT, '../frontend/dist'),
  path.join(ROOT, '../fe/dist'),
  path.join(ROOT, 'public'),
]
  .filter(Boolean)
  .map((p) => path.resolve(p));
export const CLIENT_DIST = dists.find((p) => fs.existsSync(path.join(p, 'index.html')));
export const env = { port: process.env.PORT || 5000, mongo: process.env.MONGO_URI, prod };
