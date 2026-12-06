import { describe, it, expect, beforeAll, afterAll } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import {
  User,
  Vault,
  CredentialMetadata,
  SecureNote,
  Category,
  DEFAULT_CATEGORIES,
} from "@/lib/db/models";
import {
  hashAuthKeyServer,
  verifyAuthKeyServer,
  encryptServerSecret,
  decryptServerSecret,
} from "@/lib/auth/server-auth";

let mongoServer: MongoMemoryServer | null = null;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe("Database Models, Server Auth & Ownership Isolation", () => {
  it("hashes and verifies authKey with scrypt and encrypts server TOTP secrets", () => {
    const { hash, salt } = hashAuthKeyServer("client-derived-auth-key-base64");
    expect(verifyAuthKeyServer("client-derived-auth-key-base64", hash, salt)).toBe(
      true
    );
    expect(verifyAuthKeyServer("wrong-auth-key", hash, salt)).toBe(false);

    const enc = encryptServerSecret("JBSWY3DPEHPK3PXP");
    expect(enc.ciphertext).not.toContain("JBSWY3DPEHPK3PXP");
    expect(decryptServerSecret(enc)).toBe("JBSWY3DPEHPK3PXP");
  });

  it("never stores plaintext passwords and enforces per-user ownership", async () => {
    const { hash: h1, salt: s1 } = hashAuthKeyServer("auth-key-user-1");
    const { hash: rh1, salt: rs1 } = hashAuthKeyServer("rec-key-user-1");
    const userA = await User.create({
      name: "Alice",
      email: "alice@example.com",
      authHash: h1,
      authSalt: s1,
      recoveryAuthHash: rh1,
      recoveryAuthSalt: rs1,
      kdfSalt: "random-salt-a-123456",
      kdfParams: { memorySize: 65536, iterations: 3, parallelism: 1, hashLength: 32 },
    });

    const { hash: h2, salt: s2 } = hashAuthKeyServer("auth-key-user-2");
    const { hash: rh2, salt: rs2 } = hashAuthKeyServer("rec-key-user-2");
    const userB = await User.create({
      name: "Bob",
      email: "bob@example.com",
      authHash: h2,
      authSalt: s2,
      recoveryAuthHash: rh2,
      recoveryAuthSalt: rs2,
      kdfSalt: "random-salt-b-123456",
      kdfParams: { memorySize: 65536, iterations: 3, parallelism: 1, hashLength: 32 },
    });

    await Category.insertMany(
      DEFAULT_CATEGORIES.map((c) => ({ ...c, userId: userA._id, isDefault: true }))
    );

    const credA = await CredentialMetadata.create({
      userId: userA._id,
      isFavorite: true,
      encryptedPayload: {
        ciphertext: "base64-ciphertext-blob",
        iv: "base64-iv-123456",
        aad: `credential:${userA._id}:v1`,
        version: 1,
      },
    });

    await SecureNote.create({
      userId: userA._id,
      isFavorite: false,
      encryptedPayload: {
        ciphertext: "base64-note-blob",
        iv: "base64-note-iv-1234",
        aad: `note:${userA._id}:v1`,
        version: 1,
      },
    });

    await Vault.create({
      userId: userA._id,
      encryptedDekByMaster: { ciphertext: "c1", iv: "iv123456789012", aad: "a1", version: 1 },
      encryptedDekByRecovery: { ciphertext: "c2", iv: "iv123456789012", aad: "a2", version: 1 },
      vaultVerifier: { ciphertext: "c3", iv: "iv123456789012", aad: "a3", version: 1 },
    });

    // User B query with ownership filter must return 0 records
    const userBCreds = await CredentialMetadata.find({ userId: userB._id });
    expect(userBCreds.length).toBe(0);

    // User B cannot delete User A's credential
    const unauthorizedDelete = await CredentialMetadata.findOneAndDelete({
      _id: credA._id,
      userId: userB._id,
    });
    expect(unauthorizedDelete).toBeNull();

    // Default User projection excludes authHash & authSalt
    const safeUserA = await User.findById(userA._id).lean();
    expect(safeUserA).not.toHaveProperty("authHash");
    expect(safeUserA).not.toHaveProperty("authSalt");
    expect(safeUserA).not.toHaveProperty("recoveryAuthHash");
  });
});

