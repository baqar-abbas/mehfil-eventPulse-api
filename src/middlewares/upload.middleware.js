import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { ApiError } from '../utils/ApiError.js';

const EVENT_BANNERS_DIR = path.resolve('uploads', 'events');
fs.mkdirSync(EVENT_BANNERS_DIR, { recursive: true });

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, EVENT_BANNERS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : '.jpg';
    cb(null, `${Date.now()}-${crypto.randomUUID()}${safeExt}`);
  },
});

function imageFileFilter(_req, file, cb) {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const mimeAllowed = ALLOWED_MIME_TYPES.has(file.mimetype);
  // Mobile multipart clients occasionally send application/octet-stream with a valid extension
  const extAllowed =
    ALLOWED_EXTENSIONS.has(ext) &&
    (file.mimetype === 'application/octet-stream' || mimeAllowed);

  if (mimeAllowed || extAllowed) {
    return cb(null, true);
  }

  return cb(
    new ApiError(400, 'Only JPG, JPEG, PNG, and WEBP banner images are allowed')
  );
}

const upload = multer({
  storage,
  fileFilter: imageFileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
  },
});

export const uploadEventBanner = upload.single('banner');