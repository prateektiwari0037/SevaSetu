import multer from 'multer';
import path from 'path';
import fs from 'fs';
import os from 'os';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const UPLOADS_ROOT = process.env.VERCEL
  ? path.join(os.tmpdir(), 'sevasetu-uploads')
  : path.join(__dirname, '../../uploads');
export const PUBLIC_UPLOAD_DIR = path.join(UPLOADS_ROOT, 'public');
export const PRIVATE_UPLOAD_DIR = path.join(UPLOADS_ROOT, 'private');

for (const dir of [UPLOADS_ROOT, PUBLIC_UPLOAD_DIR, PRIVATE_UPLOAD_DIR]) {
  try {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  } catch (err) {
    console.warn(`Upload directory initialization skipped for ${dir}: ${err.message}`);
  }
}

const isPrivateCategory = (req) => {
  const cat = String(req.body?.category || req.query?.category || '').toLowerCase();
  return cat === 'kyc' || cat === 'document' || cat === 'documents';
};

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, isPrivateCategory(req) ? PRIVATE_UPLOAD_DIR : PUBLIC_UPLOAD_DIR);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname).toLowerCase();
    const prefix = isPrivateCategory(req) ? 'kyc' : file.fieldname || 'file';
    cb(null, `${prefix}-${uniqueSuffix}${ext}`);
  },
});

const fileFilter = (req, file, cb) => {
  const allowedExt = /\.(jpe?g|png|webp|pdf)$/i;
  const allowedMime = /^(image\/(jpeg|jpg|png|webp)|application\/pdf)$/i;
  const ext = allowedExt.test(path.extname(file.originalname));
  const mime = allowedMime.test(file.mimetype);

  if (ext && mime) {
    return cb(null, true);
  }
  cb(new Error('Only JPG, JPEG, PNG, WEBP, and PDF files are allowed'));
};

const imageOnlyFilter = (req, file, cb) => {
  const allowedExt = /\.(jpe?g|png|webp)$/i;
  const allowedMime = /^image\/(jpeg|jpg|png|webp)$/i;
  const ext = allowedExt.test(path.extname(file.originalname));
  const mime = allowedMime.test(file.mimetype);

  if (ext && mime) {
    return cb(null, true);
  }
  cb(new Error('Only JPG, JPEG, PNG, and WEBP image files are allowed'));
};

/**
 * Inspect magic bytes on disk to ensure uploaded file is not empty or spoofed/corrupted.
 */
export function validateImageMagicBytes(filePath) {
  try {
    const stat = fs.statSync(filePath);
    if (!stat || stat.size < 12) return false;

    const fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(12);
    fs.readSync(fd, buf, 0, 12, 0);
    fs.closeSync(fd);

    // JPEG: FF D8 FF
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true;
    // WEBP: RIFF....WEBP
    if (
      buf.slice(0, 4).toString('ascii') === 'RIFF' &&
      buf.slice(8, 12).toString('ascii') === 'WEBP'
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function safeUnlinkLocalUpload(fileUrl) {
  if (!fileUrl || typeof fileUrl !== 'string') return;
  try {
    const cleanName = path.basename(fileUrl.split('?')[0]);
    for (const dir of [PUBLIC_UPLOAD_DIR, PRIVATE_UPLOAD_DIR, UPLOADS_ROOT]) {
      const candidate = path.join(dir, cleanName);
      if (candidate.startsWith(dir) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        fs.unlinkSync(candidate);
      }
    }
  } catch {
    // Ignore cleanup errors
  }
}

export const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter,
});

export const uploadImage5MB = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: imageOnlyFilter,
});
