import { argon2id } from "hash-wasm";

export interface KdfParams {
  memorySize: number;
  iterations: number;
  parallelism: number;
  hashLength: number;
}

export interface EncryptedEnvelope {
  ciphertext: string;
  iv: string;
  aad: string;
  version: number;
}

export const DEFAULT_KDF_PARAMS: KdfParams = {
  memorySize: 65536, // 64 MiB
  iterations: 3,
  parallelism: 1,
  hashLength: 32, // 256-bit master key
};

const HKDF_SALT = new TextEncoder().encode("SecureVault-HKDF-Salt-v1");
const VAULT_VERIFIER_MAGIC = "SECUREVAULT_VERIFIED_V1";

export function toBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes).toString("base64");
  }
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function fromBase64(base64: string): Uint8Array {
  if (typeof Buffer !== "undefined") {
    return new Uint8Array(Buffer.from(base64, "base64"));
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength
  ) as ArrayBuffer;
}

export function generateRandomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytes;
}

export function generateSaltBase64(length = 16): string {
  return toBase64(generateRandomBytes(length));
}

/**
 * Derives a 256-bit Master Key from the user's Master Password using Argon2id.
 */
export async function deriveMasterKey(
  masterPassword: string,
  saltBase64: string,
  params: KdfParams = DEFAULT_KDF_PARAMS
): Promise<Uint8Array> {
  const salt = fromBase64(saltBase64);
  const hash = await argon2id({
    password: masterPassword,
    salt,
    parallelism: params.parallelism,
    iterations: params.iterations,
    memorySize: params.memorySize,
    hashLength: params.hashLength,
    outputType: "binary",
  });
  return new Uint8Array(hash);
}

/**
 * Uses HKDF-SHA256 to separate the Master Key into:
 * 1. authKey (base64): sent to server for authentication (server hashes it again).
 * 2. vaultKey (non-extractable CryptoKey): stays strictly in browser memory to wrap/unwrap DEK.
 */
export async function deriveSubkeys(masterKeyBytes: Uint8Array): Promise<{
  authKey: string;
  vaultKey: CryptoKey;
}> {
  const baseKey = await crypto.subtle.importKey(
    "raw",
    toArrayBuffer(masterKeyBytes),
    "HKDF",
    false,
    ["deriveBits", "deriveKey"]
  );

  const authBits = await crypto.subtle.deriveBits(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: toArrayBuffer(HKDF_SALT),
      info: toArrayBuffer(new TextEncoder().encode("SecureVault-AuthKey-v1")),
    },
    baseKey,
    256
  );

  const vaultKey = await crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: toArrayBuffer(HKDF_SALT),
      info: toArrayBuffer(new TextEncoder().encode("SecureVault-VaultKey-v1")),
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["wrapKey", "unwrapKey", "encrypt", "decrypt"]
  );

  return {
    authKey: toBase64(new Uint8Array(authBits)),
    vaultKey,
  };
}

/**
 * Generates a fresh 256-bit Data Encryption Key (DEK).
 * Extractable=true only during setup/rotation so it can be wrapped by vaultKey and recoveryKey.
 */
export async function generateDek(extractable = true): Promise<CryptoKey> {
  return crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    extractable,
    ["encrypt", "decrypt"]
  );
}

/**
 * Generates a human-readable 256-bit Emergency Recovery Key (hex groups).
 */
export function generateRecoveryKey(): string {
  const bytes = generateRandomBytes(32);
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0").toUpperCase())
    .join("");
  // Group into 8 blocks of 8 characters for readability
  const groups = hex.match(/.{1,8}/g) ?? [hex];
  return `SVRK-${groups.join("-")}`;
}

export async function deriveRecoveryKeys(recoveryKey: string): Promise<{
  recoveryWrappingKey: CryptoKey;
  recoveryAuthKey: string;
}> {
  const normalized = recoveryKey.replace(/^SVRK-/i, "").replace(/[^0-9A-Fa-f]/g, "").toUpperCase();
  if (normalized.length !== 64) {
    throw new Error("Invalid recovery key format.");
  }
  const rawBytes = new Uint8Array(32);
  for (let i = 0; i < 32; i++) {
    rawBytes[i] = parseInt(normalized.slice(i * 2, i * 2 + 2), 16);
  }
  const baseKey = await crypto.subtle.importKey(
    "raw",
    toArrayBuffer(rawBytes),
    "HKDF",
    false,
    ["deriveKey", "deriveBits"]
  );
  rawBytes.fill(0);

  const recoveryWrappingKey = await crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: toArrayBuffer(HKDF_SALT),
      info: toArrayBuffer(new TextEncoder().encode("SecureVault-RecoveryWrap-v1")),
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["wrapKey", "unwrapKey"]
  );

  const recoveryAuthBits = await crypto.subtle.deriveBits(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: toArrayBuffer(HKDF_SALT),
      info: toArrayBuffer(new TextEncoder().encode("SecureVault-RecoveryAuth-v1")),
    },
    baseKey,
    256
  );

  return {
    recoveryWrappingKey,
    recoveryAuthKey: toBase64(new Uint8Array(recoveryAuthBits)),
  };
}

export async function deriveRecoveryWrappingKey(
  recoveryKey: string
): Promise<CryptoKey> {
  const { recoveryWrappingKey } = await deriveRecoveryKeys(recoveryKey);
  return recoveryWrappingKey;
}

export async function wrapDek(
  dek: CryptoKey,
  wrappingKey: CryptoKey,
  aad: string
): Promise<EncryptedEnvelope> {
  const iv = generateRandomBytes(12);
  const aadBytes = new TextEncoder().encode(aad);
  const wrapped = await crypto.subtle.wrapKey("raw", dek, wrappingKey, {
    name: "AES-GCM",
    iv: toArrayBuffer(iv),
    additionalData: toArrayBuffer(aadBytes),
  });
  return {
    ciphertext: toBase64(new Uint8Array(wrapped)),
    iv: toBase64(iv),
    aad,
    version: 1,
  };
}

export async function unwrapDek(
  envelope: EncryptedEnvelope,
  unwrappingKey: CryptoKey,
  extractable = false
): Promise<CryptoKey> {
  const iv = fromBase64(envelope.iv);
  const ciphertext = fromBase64(envelope.ciphertext);
  const aadBytes = new TextEncoder().encode(envelope.aad);

  return crypto.subtle.unwrapKey(
    "raw",
    toArrayBuffer(ciphertext),
    unwrappingKey,
    {
      name: "AES-GCM",
      iv: toArrayBuffer(iv),
      additionalData: toArrayBuffer(aadBytes),
    },
    { name: "AES-GCM", length: 256 },
    extractable,
    ["encrypt", "decrypt"]
  );
}

export async function encryptJsonWithDek<T>(
  dek: CryptoKey,
  payload: T,
  aad: string
): Promise<EncryptedEnvelope> {
  const iv = generateRandomBytes(12);
  const encoded = new TextEncoder().encode(JSON.stringify(payload));
  const aadBytes = new TextEncoder().encode(aad);

  const ciphertext = await crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv: toArrayBuffer(iv),
      additionalData: toArrayBuffer(aadBytes),
    },
    dek,
    toArrayBuffer(encoded)
  );

  return {
    ciphertext: toBase64(new Uint8Array(ciphertext)),
    iv: toBase64(iv),
    aad,
    version: 1,
  };
}

export async function decryptJsonWithDek<T>(
  dek: CryptoKey,
  envelope: EncryptedEnvelope,
  expectedAadPrefix?: string
): Promise<T> {
  if (expectedAadPrefix && !envelope.aad.startsWith(expectedAadPrefix)) {
    throw new Error("AAD mismatch: record context verification failed.");
  }

  const iv = fromBase64(envelope.iv);
  const ciphertext = fromBase64(envelope.ciphertext);
  const aadBytes = new TextEncoder().encode(envelope.aad);

  const plaintext = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: toArrayBuffer(iv),
      additionalData: toArrayBuffer(aadBytes),
    },
    dek,
    toArrayBuffer(ciphertext)
  );

  const json = new TextDecoder().decode(plaintext);
  return JSON.parse(json) as T;
}

export async function createVaultVerifier(
  dek: CryptoKey,
  userId: string
): Promise<EncryptedEnvelope> {
  return encryptJsonWithDek(
    dek,
    { magic: VAULT_VERIFIER_MAGIC, userId },
    `vault-verifier:${userId}:v1`
  );
}

export async function verifyVaultVerifier(
  dek: CryptoKey,
  verifier: EncryptedEnvelope,
  userId: string
): Promise<boolean> {
  try {
    const data = await decryptJsonWithDek<{ magic: string; userId: string }>(
      dek,
      verifier,
      `vault-verifier:${userId}:`
    );
    return data.magic === VAULT_VERIFIER_MAGIC && data.userId === userId;
  } catch {
    return false;
  }
}
