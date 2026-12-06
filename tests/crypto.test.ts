import { describe, it, expect } from "vitest";
import {
  DEFAULT_KDF_PARAMS,
  generateSaltBase64,
  deriveMasterKey,
  deriveSubkeys,
  generateDek,
  generateRecoveryKey,
  deriveRecoveryKeys,
  wrapDek,
  unwrapDek,
  encryptJsonWithDek,
  decryptJsonWithDek,
  createVaultVerifier,
  verifyVaultVerifier,
} from "@/lib/crypto/vault-crypto";
import {
  generateSecurePassword,
  generateMultiplePasswords,
  evaluatePasswordStrength,
} from "@/lib/crypto/password-generator";
import { analyzeVaultSecurity } from "@/lib/security/password-audit";

describe("Zero-Knowledge Vault Cryptography", () => {
  it("derives separated authKey and vaultKey from Master Password via Argon2id + HKDF", async () => {
    const salt = generateSaltBase64(16);
    const masterKey = await deriveMasterKey(
      "CorrectHorseBatteryStaple!99",
      salt,
      { ...DEFAULT_KDF_PARAMS, memorySize: 16384, iterations: 1 }
    );
    expect(masterKey).toBeInstanceOf(Uint8Array);
    expect(masterKey.byteLength).toBe(32);

    const { authKey, vaultKey } = await deriveSubkeys(masterKey);
    expect(typeof authKey).toBe("string");
    expect(authKey.length).toBeGreaterThan(20);
    expect(vaultKey.type).toBe("secret");
    expect(vaultKey.extractable).toBe(false);
  });

  it("wraps/unwraps DEK, verifies vaultVerifier, and encrypts/decrypts with unique nonces", async () => {
    const salt = generateSaltBase64(16);
    const masterKey = await deriveMasterKey("MySuperSecretMasterPass#2026", salt, {
      ...DEFAULT_KDF_PARAMS,
      memorySize: 16384,
      iterations: 1,
    });
    const { vaultKey } = await deriveSubkeys(masterKey);

    const dek = await generateDek(true);
    const wrappedMaster = await wrapDek(dek, vaultKey, "dek-master:test@example.com:v1");
    const verifier = await createVaultVerifier(dek, "test@example.com");

    const unwrappedDek = await unwrapDek(wrappedMaster, vaultKey, false);
    expect(unwrappedDek.extractable).toBe(false);

    const isVerified = await verifyVaultVerifier(
      unwrappedDek,
      verifier,
      "test@example.com"
    );
    expect(isVerified).toBe(true);

    const wrongEmailVerified = await verifyVaultVerifier(
      unwrappedDek,
      verifier,
      "attacker@example.com"
    );
    expect(wrongEmailVerified).toBe(false);

    const payload = { title: "GitHub", password: "X9p#72Lm!qR8_SuperSecret" };
    const env1 = await encryptJsonWithDek(unwrappedDek, payload, "credential:u1:v1");
    const env2 = await encryptJsonWithDek(unwrappedDek, payload, "credential:u1:v1");

    // Unique 96-bit nonces and ciphertexts for identical plaintext
    expect(env1.iv).not.toBe(env2.iv);
    expect(env1.ciphertext).not.toBe(env2.ciphertext);

    const dec1 = await decryptJsonWithDek<typeof payload>(
      unwrappedDek,
      env1,
      "credential:u1:"
    );
    expect(dec1).toEqual(payload);

    // Tampered AAD must fail decryption
    await expect(
      decryptJsonWithDek(
        unwrappedDek,
        { ...env1, aad: "credential:attacker:v1" },
        "credential:attacker:"
      )
    ).rejects.toThrow();
  });

  it("supports Emergency Recovery Key unwrapping without data loss", async () => {
    const dek = await generateDek(true);
    const recoveryKey = generateRecoveryKey();
    expect(recoveryKey.startsWith("SVRK-")).toBe(true);

    const { recoveryWrappingKey, recoveryAuthKey } =
      await deriveRecoveryKeys(recoveryKey);
    expect(recoveryAuthKey.length).toBeGreaterThan(20);

    const wrappedByRecovery = await wrapDek(
      dek,
      recoveryWrappingKey,
      "dek-recovery:user@example.com:v1"
    );
    const verifier = await createVaultVerifier(dek, "user@example.com");

    const recoveredDek = await unwrapDek(wrappedByRecovery, recoveryWrappingKey, false);
    expect(await verifyVaultVerifier(recoveredDek, verifier, "user@example.com")).toBe(
      true
    );
  });
});

describe("CSPRNG Password Generator & Local Security Audit", () => {
  it("generates passwords respecting character sets and excluding ambiguous characters", () => {
    const pwd = generateSecurePassword({
      length: 24,
      uppercase: true,
      lowercase: true,
      numbers: true,
      symbols: true,
      excludeAmbiguous: true,
    });
    expect(pwd.length).toBe(24);
    expect(/[0OIl1|]/.test(pwd)).toBe(false);

    const batch = generateMultiplePasswords(
      {
        length: 16,
        uppercase: true,
        lowercase: true,
        numbers: true,
        symbols: false,
        excludeAmbiguous: false,
      },
      5
    );
    expect(batch.length).toBe(5);
    expect(new Set(batch).size).toBe(5);
  });

  it("detects weak, reused, and old passwords locally", () => {
    const oldDate = new Date(Date.now() - 120 * 24 * 60 * 60 * 1000).toISOString();
    const nowDate = new Date().toISOString();

    const audit = analyzeVaultSecurity(
      [
        {
          id: "1",
          categoryId: null,
          isFavorite: true,
          title: "Site A",
          url: "",
          username: "a",
          email: "",
          password: "123",
          notes: "",
          tags: [],
          createdAt: oldDate,
          updatedAt: oldDate,
        },
        {
          id: "2",
          categoryId: null,
          isFavorite: false,
          title: "Site B",
          url: "",
          username: "b",
          email: "",
          password: "ReusedStrong!Password#2026",
          notes: "",
          tags: [],
          createdAt: nowDate,
          updatedAt: nowDate,
        },
        {
          id: "3",
          categoryId: null,
          isFavorite: false,
          title: "Site C",
          url: "",
          username: "c",
          email: "",
          password: "ReusedStrong!Password#2026",
          notes: "",
          tags: [],
          createdAt: nowDate,
          updatedAt: nowDate,
        },
      ],
      false
    );

    expect(audit.totalCredentials).toBe(3);
    expect(audit.favoriteCount).toBe(1);
    expect(audit.weakCredentials.length).toBe(1);
    expect(audit.reusedCount).toBe(2);
    expect(audit.oldCredentials.length).toBe(1);
    expect(evaluatePasswordStrength("X9p#72Lm!qR8_StrongPwd").score).toBeGreaterThanOrEqual(3);
  });
});

