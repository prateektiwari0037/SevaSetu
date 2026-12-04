import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import {
  upload,
  PRIVATE_UPLOAD_DIR,
  PUBLIC_UPLOAD_DIR,
  UPLOADS_ROOT,
  validateImageMagicBytes,
  safeUnlinkLocalUpload,
} from '../../middleware/upload.js';
import { authenticateToken } from '../../middleware/auth.js';
import { ProviderProfile } from '../../models/index.js';
import { successResponse, errorResponse } from '../../utils/apiResponse.js';

const router = Router();

router.post(
  '/',
  authenticateToken,
  upload.single('file'),
  (req, res) => {
    if (!req.file) {
      return errorResponse(res, 'No file uploaded or invalid file format', 400);
    }

    const isImage = req.file.mimetype?.startsWith('image/');
    if (isImage && !validateImageMagicBytes(req.file.path)) {
      try {
        fs.unlinkSync(req.file.path);
      } catch {}
      return errorResponse(res, 'Corrupted or invalid image file contents', 400);
    }

    const category = String(req.body?.category || 'evidence').toLowerCase();
    const isPrivate = category === 'kyc' || category === 'document' || category === 'documents';
    const fileUrl = isPrivate
      ? `/api/v1/uploads/private/${req.file.filename}`
      : `/uploads/public/${req.file.filename}`;

    return successResponse(
      res,
      'File uploaded successfully',
      {
        filename: req.file.filename,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        sizeBytes: req.file.size,
        category,
        isPrivate,
        url: fileUrl,
      },
      201
    );
  }
);

/**
 * Authenticated access for private KYC / identity documents.
 * Prevents path traversal and limits access strictly to ADMIN or owning PROVIDER.
 */
router.get('/private/:filename', authenticateToken, async (req, res, next) => {
  try {
    const safeFilename = path.basename(req.params.filename || '');
    if (!safeFilename || safeFilename !== req.params.filename) {
      return errorResponse(res, 'Invalid filename', 400);
    }

    let authorized = req.user.role === 'ADMIN';

    if (!authorized && req.user.role === 'PROVIDER') {
      const provider = await ProviderProfile.findOne({ userId: req.user._id }).lean();
      if (provider && Array.isArray(provider.documents)) {
        authorized = provider.documents.some((doc) => {
          const urls = [doc.frontImageUrl, doc.backImageUrl, doc.documentUrl].filter(Boolean);
          return urls.some((u) => path.basename(String(u)) === safeFilename);
        });
      }
    }

    if (!authorized) {
      return errorResponse(res, 'You are not authorized to access this private document', 403);
    }

    const privatePath = path.join(PRIVATE_UPLOAD_DIR, safeFilename);
    const legacyPath = path.join(UPLOADS_ROOT, safeFilename);
    const publicPath = path.join(PUBLIC_UPLOAD_DIR, safeFilename);

    const targetPath = [privatePath, legacyPath, publicPath].find(
      (p) => fs.existsSync(p) && fs.statSync(p).isFile()
    );

    if (!targetPath) {
      return errorResponse(res, 'Document file not found', 404);
    }

    return res.sendFile(targetPath);
  } catch (error) {
    next(error);
  }
});

export { safeUnlinkLocalUpload };
export default router;
