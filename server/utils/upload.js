import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import crypto from 'crypto';
import fs from 'fs/promises';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const UPLOADS_DIR = path.resolve(__dirname, '../uploads');

const ALLOWED_MIME = new Map([
  ['image/jpeg', '.jpg'],
  ['image/jpg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
  ['image/gif', '.gif'],
  ['image/svg+xml', '.svg'],
  ['model/gltf-binary', '.glb'],
  ['model/gltf+json', '.gltf'],
]);

export const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const isGlbFallback =
      (ext === '.glb' || ext === '.gltf') &&
      (!file.mimetype ||
        file.mimetype === 'application/octet-stream' ||
        file.mimetype === 'application/x-tgif');
    if (!ALLOWED_MIME.has(file.mimetype) && !isGlbFallback) {
      const err = new Error('Only JPG, PNG, WEBP, GIF, SVG images or GLB/GLTF 3D models are allowed.');
      err.statusCode = 400;
      return cb(err);
    }
    cb(null, true);
  },
});

function isR2Configured() {
  return Boolean(
    process.env.R2_ACCOUNT_ID?.trim() &&
      process.env.R2_ACCESS_KEY_ID?.trim() &&
      process.env.R2_SECRET_ACCESS_KEY?.trim() &&
      process.env.R2_BUCKET_NAME?.trim() &&
      process.env.R2_PUBLIC_URL?.trim()
  );
}

/**
 * Persists an uploaded image buffer to Cloudflare R2 when configured,
 * or falls back to local server/uploads/ storage.
 */
export async function persistUploadedImage(file, folder = 'products') {
  const origExt = path.extname(file.originalname || '').toLowerCase();
  const ext =
    ALLOWED_MIME.get(file.mimetype) ||
    (origExt === '.glb' || origExt === '.gltf' ? origExt : '.png');
  const safeFolder = folder.replace(/[^a-zA-Z0-9_-]/g, '') || 'products';
  const filename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;

  if (isR2Configured()) {
    const client = new S3Client({
      region: 'auto',
      endpoint: `https://${process.env.R2_ACCOUNT_ID.trim()}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID.trim(),
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY.trim(),
      },
    });

    const key = `${safeFolder}/${filename}`;
    await client.send(
      new PutObjectCommand({
        Bucket: process.env.R2_BUCKET_NAME.trim(),
        Key: key,
        Body: file.buffer,
        ContentType: file.mimetype,
      })
    );

    const baseUrl = process.env.R2_PUBLIC_URL.trim().replace(/\/+$/, '');
    return {
      url: `${baseUrl}/${key}`,
      storage: 'r2',
      key,
    };
  }

  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  const localName = `${safeFolder}-${filename}`;
  await fs.writeFile(path.join(UPLOADS_DIR, localName), file.buffer);

  return {
    url: `/uploads/${localName}`,
    storage: 'local',
    key: localName,
  };
}
