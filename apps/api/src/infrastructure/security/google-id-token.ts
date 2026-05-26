import { createPublicKey, verify } from 'node:crypto';
import { env } from '../../shared/config/env.js';
import { AppError } from '../../shared/errors/app-error.js';

type GoogleJwk = {
  kid: string;
  kty: string;
  alg: string;
  use: string;
  n: string;
  e: string;
};

type GoogleClaims = {
  iss: string;
  aud: string;
  sub: string;
  email: string;
  email_verified: boolean;
  name?: string;
  picture?: string;
  exp: number;
};

let cachedKeys: { expiresAt: number; keys: GoogleJwk[] } | undefined;

function parseJsonPart<T>(tokenPart: string): T {
  return JSON.parse(Buffer.from(tokenPart, 'base64url').toString('utf8')) as T;
}

async function getGoogleKeys() {
  if (cachedKeys && cachedKeys.expiresAt > Date.now()) {
    return cachedKeys.keys;
  }

  const response = await fetch('https://www.googleapis.com/oauth2/v3/certs');
  if (!response.ok) {
    throw new AppError('GoogleKeyFetchFailed', 'Unable to validate Google sign-in right now.', 503);
  }

  const cacheControl = response.headers.get('cache-control') ?? '';
  const maxAge = Number(cacheControl.match(/max-age=(\d+)/)?.[1] ?? 3600);
  const body = await response.json() as { keys: GoogleJwk[] };
  cachedKeys = {
    expiresAt: Date.now() + maxAge * 1000,
    keys: body.keys
  };

  return body.keys;
}

export async function verifyGoogleIdToken(idToken: string) {
  const [encodedHeader, encodedPayload, encodedSignature] = idToken.split('.');
  if (!encodedHeader || !encodedPayload || !encodedSignature) {
    throw new AppError('InvalidGoogleToken', 'Google sign-in token is malformed.', 401);
  }

  const header = parseJsonPart<{ alg: string; kid: string }>(encodedHeader);
  if (header.alg !== 'RS256') {
    throw new AppError('InvalidGoogleToken', 'Google sign-in token algorithm is not supported.', 401);
  }

  const keys = await getGoogleKeys();
  const jwk = keys.find((key) => key.kid === header.kid);
  if (!jwk) {
    throw new AppError('InvalidGoogleToken', 'Google sign-in token key is not recognized.', 401);
  }

  const publicKey = createPublicKey({ key: jwk, format: 'jwk' });
  const validSignature = verify(
    'RSA-SHA256',
    Buffer.from(`${encodedHeader}.${encodedPayload}`),
    publicKey,
    Buffer.from(encodedSignature, 'base64url')
  );

  if (!validSignature) {
    throw new AppError('InvalidGoogleToken', 'Google sign-in token signature is invalid.', 401);
  }

  const claims = parseJsonPart<GoogleClaims>(encodedPayload);
  const validIssuer = claims.iss === 'accounts.google.com' || claims.iss === 'https://accounts.google.com';
  const validAudience = claims.aud === env.GOOGLE_OAUTH_CLIENT_ID;
  const validExpiry = claims.exp > Math.floor(Date.now() / 1000);

  if (!validIssuer || !validAudience || !validExpiry || !claims.email_verified) {
    throw new AppError('InvalidGoogleToken', 'Google sign-in token could not be accepted.', 401);
  }

  return {
    googleSub: claims.sub,
    email: claims.email.toLowerCase(),
    emailVerified: claims.email_verified,
    name: claims.name,
    picture: claims.picture
  };
}
