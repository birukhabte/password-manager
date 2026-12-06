import { z } from "zod";

export const encryptedEnvelopeSchema = z.object({
  ciphertext: z.string().min(1).max(2_000_000),
  iv: z.string().min(12).max(64),
  aad: z.string().min(1).max(512),
  version: z.number().int().min(1).max(10).default(1),
});

export const kdfParamsSchema = z.object({
  memorySize: z.number().int().min(16384).max(524288),
  iterations: z.number().int().min(1).max(20),
  parallelism: z.number().int().min(1).max(8),
  hashLength: z.number().int().min(32).max(64),
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  email: z.string().trim().email("Invalid email address").toLowerCase(),
  authKey: z.string().min(32, "Invalid authentication key").max(256),
  recoveryAuthKey: z.string().min(32, "Invalid recovery auth key").max(256),
  kdfSalt: z.string().min(16, "Invalid KDF salt").max(128),
  kdfParams: kdfParamsSchema,
  encryptedDekByMaster: encryptedEnvelopeSchema,
  encryptedDekByRecovery: encryptedEnvelopeSchema,
  vaultVerifier: encryptedEnvelopeSchema,
});

export const loginChallengeSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
});

export const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  authKey: z.string().min(32).max(256),
  totpCode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "TOTP code must be 6 digits")
    .optional(),
});

export const credentialPayloadSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(150),
  url: z.string().trim().max(500).optional().default(""),
  username: z.string().trim().max(200).optional().default(""),
  email: z.string().trim().max(200).optional().default(""),
  password: z.string().min(1, "Password is required").max(2000),
  notes: z.string().max(10000).optional().default(""),
  tags: z.array(z.string().trim().max(40)).max(20).optional().default([]),
});

export const createCredentialSchema = z.object({
  categoryId: z.string().nullable().optional(),
  isFavorite: z.boolean().optional().default(false),
  encryptedPayload: encryptedEnvelopeSchema,
});

export const updateCredentialSchema = z.object({
  categoryId: z.string().nullable().optional(),
  isFavorite: z.boolean().optional(),
  encryptedPayload: encryptedEnvelopeSchema.optional(),
});

export const notePayloadSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(150),
  content: z.string().min(1, "Content is required").max(50000),
  tags: z.array(z.string().trim().max(40)).max(20).optional().default([]),
});

export const createNoteSchema = z.object({
  categoryId: z.string().nullable().optional(),
  isFavorite: z.boolean().optional().default(false),
  encryptedPayload: encryptedEnvelopeSchema,
});

export const updateNoteSchema = z.object({
  categoryId: z.string().nullable().optional(),
  isFavorite: z.boolean().optional(),
  encryptedPayload: encryptedEnvelopeSchema.optional(),
});

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Category name is required").max(50),
  icon: z.string().trim().min(1).max(40).default("Folder"),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Color must be a valid hex code")
    .default("#3B82F6"),
});

export const updateSettingsSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  autoLockMinutes: z.number().int().min(1).max(120).optional(),
  clipboardClearSeconds: z.number().int().min(5).max(300).optional(),
});

export const rotateMasterPasswordSchema = z.object({
  currentAuthKey: z.string().min(32).max(256),
  newAuthKey: z.string().min(32).max(256),
  newKdfSalt: z.string().min(16).max(128),
  newKdfParams: kdfParamsSchema,
  newEncryptedDekByMaster: encryptedEnvelopeSchema,
});

export const recoverMasterPasswordSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  recoveryAuthKey: z.string().min(32).max(256),
  newAuthKey: z.string().min(32).max(256),
  newKdfSalt: z.string().min(16).max(128),
  newKdfParams: kdfParamsSchema,
  newEncryptedDekByMaster: encryptedEnvelopeSchema,
});

export const backupFileSchema = z.object({
  format: z.literal("securevault-encrypted-backup"),
  version: z.literal(1),
  exportedAt: z.string(),
  kdfSalt: z.string(),
  kdfParams: kdfParamsSchema,
  encryptedDekByMaster: encryptedEnvelopeSchema,
  vaultVerifier: encryptedEnvelopeSchema,
  categories: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      icon: z.string(),
      color: z.string(),
      isDefault: z.boolean(),
    })
  ),
  credentials: z.array(
    z.object({
      id: z.string(),
      categoryName: z.string().nullable(),
      isFavorite: z.boolean(),
      encryptedPayload: encryptedEnvelopeSchema,
      createdAt: z.string(),
      updatedAt: z.string(),
    })
  ),
  notes: z.array(
    z.object({
      id: z.string(),
      categoryName: z.string().nullable(),
      isFavorite: z.boolean(),
      encryptedPayload: encryptedEnvelopeSchema,
      createdAt: z.string(),
      updatedAt: z.string(),
    })
  ),
});
