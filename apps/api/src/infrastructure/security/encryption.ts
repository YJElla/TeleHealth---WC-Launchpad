import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { env } from '../../shared/config/env.js';

const ALGORITHM = 'aes-256-gcm';

function getMasterKey() {
  const key = Buffer.from(env.FIELD_ENCRYPTION_MASTER_KEY_BASE64, 'base64');
  if (key.length !== 32) {
    throw new Error('FIELD_ENCRYPTION_MASTER_KEY_BASE64 must decode to 32 bytes.');
  }

  return key;
}

export type EncryptedValue = {
  ciphertext: Buffer;
  nonce: Buffer;
  tag: Buffer;
  encryptionKeyId: string;
};

export function encryptJson(value: unknown): EncryptedValue {
  const nonce = randomBytes(12);
  const cipher = createCipheriv(ALGORITHM, getMasterKey(), nonce);
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(value), 'utf8'),
    cipher.final()
  ]);

  return {
    ciphertext,
    nonce,
    tag: cipher.getAuthTag(),
    encryptionKeyId: env.FIELD_ENCRYPTION_KEY_ID
  };
}

export function decryptJson<T>(value: EncryptedValue): T {
  const decipher = createDecipheriv(ALGORITHM, getMasterKey(), value.nonce);
  decipher.setAuthTag(value.tag);

  const plaintext = Buffer.concat([
    decipher.update(value.ciphertext),
    decipher.final()
  ]).toString('utf8');

  return JSON.parse(plaintext) as T;
}
