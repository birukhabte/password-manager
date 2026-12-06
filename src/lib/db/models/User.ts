import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IEncryptedEnvelope {
  ciphertext: string;
  iv: string;
  aad: string;
  version: number;
}

export interface IKdfParams {
  memorySize: number;
  iterations: number;
  parallelism: number;
  hashLength: number;
}

export interface IServerEncryptedSecret {
  ciphertext: string;
  iv: string;
  authTag: string;
}

export interface IUser extends Document {
  email: string;
  name: string;
  authHash: string;
  authSalt: string;
  recoveryAuthHash: string;
  recoveryAuthSalt: string;
  kdfSalt: string;
  kdfParams: IKdfParams;
  totpEnabled: boolean;
  totpSecretEncrypted: IServerEncryptedSecret | null;
  failedLoginAttempts: number;
  lockedUntil: Date | null;
  autoLockMinutes: number;
  clipboardClearSeconds: number;
  createdAt: Date;
  updatedAt: Date;
}

const KdfParamsSchema = new Schema<IKdfParams>(
  {
    memorySize: { type: Number, required: true, default: 65536 },
    iterations: { type: Number, required: true, default: 3 },
    parallelism: { type: Number, required: true, default: 1 },
    hashLength: { type: Number, required: true, default: 32 },
  },
  { _id: false }
);

const ServerEncryptedSecretSchema = new Schema<IServerEncryptedSecret>(
  {
    ciphertext: { type: String, required: true },
    iv: { type: String, required: true },
    authTag: { type: String, required: true },
  },
  { _id: false }
);

const UserSchema = new Schema<IUser>(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    authHash: {
      type: String,
      required: true,
      select: false,
    },
    authSalt: {
      type: String,
      required: true,
      select: false,
    },
    recoveryAuthHash: {
      type: String,
      required: true,
      select: false,
    },
    recoveryAuthSalt: {
      type: String,
      required: true,
      select: false,
    },
    kdfSalt: {
      type: String,
      required: true,
    },
    kdfParams: {
      type: KdfParamsSchema,
      required: true,
    },
    totpEnabled: {
      type: Boolean,
      default: false,
    },
    totpSecretEncrypted: {
      type: ServerEncryptedSecretSchema,
      default: null,
      select: false,
    },
    failedLoginAttempts: {
      type: Number,
      default: 0,
    },
    lockedUntil: {
      type: Date,
      default: null,
    },
    autoLockMinutes: {
      type: Number,
      default: 15,
      min: 1,
      max: 120,
    },
    clipboardClearSeconds: {
      type: Number,
      default: 30,
      min: 5,
      max: 300,
    },
  },
  { timestamps: true }
);

export const User: Model<IUser> =
  mongoose.models.User || mongoose.model<IUser>("User", UserSchema);
