import crypto from 'crypto';
import env from '../config/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ERROR_CODES, HTTP_STATUS } from '../utils/constants.js';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const PREFIX = 'enc';

function getEncryptionKey() {
  if (!env.ENCRYPTION_KEY) {
    throw new ApiError(
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      ERROR_CODES.INTERNAL_ERROR,
      'ENCRYPTION_KEY is not configured'
    );
  }

  const key = Buffer.from(env.ENCRYPTION_KEY, 'hex');

  if (key.length !== 32) {
    throw new ApiError(
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      ERROR_CODES.INTERNAL_ERROR,
      'ENCRYPTION_KEY must be a 64-character hex string (32 bytes)'
    );
  }

  return key;
}

/**
 * Encrypts plaintext using AES-256-GCM.
 * Output format: enc:{iv}:{authTag}:{ciphertext} (hex-encoded segments).
 */
export function encrypt(plaintext) {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return `${PREFIX}:${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

/**
 * Decrypts a value produced by encrypt().
 */
export function decrypt(ciphertext) {
  const key = getEncryptionKey();
  const parts = ciphertext.split(':');

  if (parts.length !== 4 || parts[0] !== PREFIX) {
    throw new ApiError(
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      ERROR_CODES.INTERNAL_ERROR,
      'Invalid encrypted data format'
    );
  }

  const [, ivHex, authTagHex, encryptedHex] = parts;
  const decipher = crypto.createDecipheriv(ALGORITHM, key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(encryptedHex, 'hex')),
    decipher.final(),
  ]);

  return decrypted.toString('utf8');
}
