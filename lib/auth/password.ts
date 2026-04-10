import "client-only";

const encoder = new TextEncoder();
const HASH_ITERATIONS = 120_000;

function bytesToBase64(bytes: Uint8Array) {
  let value = "";

  bytes.forEach((byte) => {
    value += String.fromCharCode(byte);
  });

  return btoa(value);
}

function base64ToBytes(value: string) {
  const decoded = atob(value);
  return Uint8Array.from(decoded, (char) => char.charCodeAt(0));
}

function toArrayBuffer(bytes: Uint8Array) {
  return Uint8Array.from(bytes).buffer;
}

async function deriveHash(password: string, salt: Uint8Array) {
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );

  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      iterations: HASH_ITERATIONS,
      salt: toArrayBuffer(salt),
    },
    keyMaterial,
    256,
  );

  return new Uint8Array(derivedBits);
}

export async function hashPassword(password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await deriveHash(password, salt);

  return `${HASH_ITERATIONS}.${bytesToBase64(salt)}.${bytesToBase64(hash)}`;
}

export async function verifyPassword(password: string, storedHash: string) {
  const [iterations, encodedSalt, encodedHash] = storedHash.split(".");

  if (!iterations || !encodedSalt || !encodedHash) {
    return false;
  }

  if (Number(iterations) !== HASH_ITERATIONS) {
    return false;
  }

  const computedHash = await deriveHash(password, base64ToBytes(encodedSalt));
  return bytesToBase64(computedHash) === encodedHash;
}
