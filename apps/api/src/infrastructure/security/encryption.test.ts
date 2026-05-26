import { describe, expect, it } from 'vitest';
import { decryptJson, encryptJson } from './encryption.js';

describe('field encryption helpers', () => {
  it('round trips JSON values without keeping plaintext in ciphertext', () => {
    const encrypted = encryptJson({ concern: 'headache' });

    expect(encrypted.ciphertext.toString('utf8')).not.toContain('headache');
    expect(decryptJson<{ concern: string }>(encrypted)).toEqual({ concern: 'headache' });
  });
});
