import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import RefreshSession from '../models/RefreshSession.js';

export const getJwtSecret = () =>
  process.env.JWT_SECRET || 'sevasetu_jwt_super_secret_production_key_2026';

export const getJwtExpiresIn = () => process.env.JWT_EXPIRES_IN || '15m';

const REFRESH_DAYS = 7;

export function generateAccessToken(user) {
  return jwt.sign(
    {
      userId: user._id || user.id,
      email: user.email,
      role: user.role,
    },
    getJwtSecret(),
    { expiresIn: getJwtExpiresIn() }
  );
}

export function hashToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function generateCryptoToken() {
  return crypto.randomBytes(32).toString('hex');
}

export async function createRefreshSession(user, req) {
  const rawRefreshToken = crypto.randomBytes(40).toString('hex');
  const tokenHash = hashToken(rawRefreshToken);
  const expiresAt = new Date(Date.now() + REFRESH_DAYS * 24 * 60 * 60 * 1000);

  const session = await RefreshSession.create({
    userId: user._id || user.id,
    tokenHash,
    userAgent: req?.headers['user-agent'] || '',
    ipAddress: req?.ip || req?.socket?.remoteAddress || '',
    expiresAt,
  });

  return { rawRefreshToken, session };
}

function getRefreshCookieOptions(res) {
  const req = res?.req;
  const forwardedProto = String(req?.headers?.['x-forwarded-proto'] || '').toLowerCase();
  const isHttps =
    process.env.NODE_ENV === 'production' ||
    Boolean(req?.secure) ||
    forwardedProto.includes('https');

  return {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    path: '/api/v1/auth',
  };
}

export function setRefreshCookie(res, rawRefreshToken) {
  res.cookie('sevasetu_refresh_token', rawRefreshToken, {
    ...getRefreshCookieOptions(res),
    maxAge: REFRESH_DAYS * 24 * 60 * 60 * 1000,
  });
}

export function clearRefreshCookie(res) {
  res.clearCookie('sevasetu_refresh_token', getRefreshCookieOptions(res));
}
