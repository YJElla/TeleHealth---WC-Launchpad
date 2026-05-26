import { describe, expect, it } from 'vitest';
import { createAccessToken, createRefreshToken, hashRefreshToken, verifyAccessToken } from './token.js';

describe('token security helpers', () => {
  it('creates and verifies access tokens', () => {
    const token = createAccessToken({ sub: 'user-1', role: 'patient' });

    expect(verifyAccessToken<{ sub: string; role: string }>(token)).toMatchObject({
      sub: 'user-1',
      role: 'patient'
    });
  });

  it('hashes refresh tokens deterministically without storing the raw token', () => {
    const token = createRefreshToken();

    expect(hashRefreshToken(token)).toEqual(hashRefreshToken(token));
    expect(hashRefreshToken(token)).not.toEqual(token);
  });
});
