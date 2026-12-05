// Private-mode cryptography (WebCrypto only, no dependencies).
//
// - Device data is sealed with AES-256-GCM under a non-extractable key generated on
//   this device: page scripts can use the key but cannot read its bytes.
// - Backups are sealed with a key derived from a password the user chooses, using
//   PBKDF2-HMAC-SHA256 at 600,000 iterations (OWASP Password Storage Cheat Sheet), so a
//   backup file can be moved to another device.

export type Sealed = { iv: string; data: string };

export const BACKUP_ITERATIONS = 600_000;
const BACKUP_FORMAT = 'dr-aria-private-backup';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromBase64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

export const newDeviceKey = () =>
  crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);

export async function sealJson(key: CryptoKey, value: unknown): Promise<Sealed> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoder.encode(JSON.stringify(value)));
  return { iv: toBase64(iv), data: toBase64(new Uint8Array(data)) };
}

export async function openJson<T>(key: CryptoKey, sealed: Sealed): Promise<T> {
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(sealed.iv) }, key, fromBase64(sealed.data));
  return JSON.parse(decoder.decode(plain)) as T;
}

async function backupKey(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/** A self-describing, password-protected backup file (JSON text). */
export async function encryptBackup(value: unknown, password: string, iterations = BACKUP_ITERATIONS): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const sealed = await sealJson(await backupKey(password, salt, iterations), value);
  return JSON.stringify({ format: BACKUP_FORMAT, version: 1, kdf: 'PBKDF2-SHA256', iterations, salt: toBase64(salt), ...sealed });
}

/** Throws if the file is not a backup or the password is wrong. */
export async function decryptBackup<T>(text: string, password: string): Promise<T> {
  const file = JSON.parse(text);
  if (file?.format !== BACKUP_FORMAT || file.version !== 1) throw new Error('This is not a Dr. Aria private backup.');
  const key = await backupKey(password, fromBase64(file.salt), file.iterations);
  try {
    return await openJson<T>(key, { iv: file.iv, data: file.data });
  } catch {
    throw new Error('Wrong password, or the backup file is damaged.');
  }
}
