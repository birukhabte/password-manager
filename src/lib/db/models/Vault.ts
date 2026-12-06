import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import type { IEncryptedEnvelope } from "./User";

export const EncryptedEnvelopeSchema = new Schema<IEncryptedEnvelope>(
  {
    ciphertext: { type: String, required: true },
    iv: { type: String, required: true },
    aad: { type: String, required: true },
    version: { type: Number, required: true, default: 1 },
  },
  { _id: false }
);

export interface IVault extends Document {
  userId: Types.ObjectId;
  encryptedDekByMaster: IEncryptedEnvelope;
  encryptedDekByRecovery: IEncryptedEnvelope;
  vaultVerifier: IEncryptedEnvelope;
  version: number;
  lastUnlockedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const VaultSchema = new Schema<IVault>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    encryptedDekByMaster: {
      type: EncryptedEnvelopeSchema,
      required: true,
    },
    encryptedDekByRecovery: {
      type: EncryptedEnvelopeSchema,
      required: true,
    },
    vaultVerifier: {
      type: EncryptedEnvelopeSchema,
      required: true,
    },
    version: {
      type: Number,
      default: 1,
    },
    lastUnlockedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

export const Vault: Model<IVault> =
  mongoose.models.Vault || mongoose.model<IVault>("Vault", VaultSchema);

