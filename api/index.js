import app from '../Backend/src/app.js';
import { ensureDB } from '../Backend/src/config/db.js';

export default async function handler(req, res) {
  try {
    if (req.url) {
      const parsed = new URL(req.url, 'http://localhost');
      const targetPath = parsed.searchParams.get('__vercel_path');
      if (targetPath) {
        parsed.searchParams.delete('__vercel_path');
        const query = parsed.searchParams.toString();
        req.url = query ? `${targetPath}?${query}` : targetPath;
      }
    }

    await ensureDB();

    await new Promise((resolve, reject) => {
      res.once('finish', resolve);
      res.once('close', resolve);
      res.once('error', reject);
      app(req, res);
    });
  } catch (error) {
    console.error('Vercel API handler error:', error?.message || error);
    if (!res.headersSent) {
      res.status(503).json({
        success: false,
        message: 'Service temporarily unavailable. Please verify database connectivity and environment variables.',
      });
    }
  }
}
