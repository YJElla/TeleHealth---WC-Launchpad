import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { env } from '../../shared/config/env.js';

type JwtPayload = Record<string, string | number | boolean | null>;

function base64Url(input: Buffer | string) {
  return Buffer.from(input).toString('base64url');
}

function sign(input: string, secret: string) {
  return createHmac('sha256', secret).update(input).digest('base64url');
}

export function createAccessToken(payload: JwtPayload) {
  const now = Math.floor(Date.now() / 1000);
  const body = {
    ...payload,
    iat: now,
    exp: now + env.ACCESS_TOKEN_TTL_SECONDS
  };
  const encodedHeader = base64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const encodedPayload = base64Url(JSON.stringify(body));
  const signingInput = `${encodedHeader}.${encodedPayload}`;

  return `${signingInput}.${sign(signingInput, env.JWT_ACCESS_SECRET)}`;
}

export function verifyAccessToken<T extends JwtPayload>(token: string): T {
  const [encodedHeader, encodedPayload, signature] = token.split('.');
  if (!encodedHeader || !encodedPayload || !signature) {
    throw new Error('Malformed token.');
  }

  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const expected = sign(signingInput, env.JWT_ACCESS_SECRET);
  const signatureBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  const valid = signatureBuffer.length === expectedBuffer.length
    && timingSafeEqual(signatureBuffer, expectedBuffer);
  if (!valid) {
    throw new Error('Invalid token signature.');
  }

  const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as T & { exp?: number };
  if (typeof payload.exp !== 'number' || payload.exp < Math.floor(Date.now() / 1000)) {
    throw new Error('Token expired.');
  }

  return payload;
}

export function createRefreshToken() {
  return randomBytes(48).toString('base64url');
}

export function hashRefreshToken(token: string) {
  return createHmac('sha256', env.JWT_REFRESH_SECRET).update(token).digest('hex');
}
