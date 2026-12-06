import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export const SECURITY_EVENT_TYPES = [
  "ACCOUNT_CREATED",
  "LOGIN_SUCCESS",
  "LOGIN_FAILED",
  "LOGOUT",
  "VAULT_CREATED",
  "VAULT_UNLOCKED",
  "VAULT_LOCKED",
  "MASTER_PASSWORD_CHANGED",
  "RECOVERY_KEY_USED",
  "TOTP_ENABLED",
  "TOTP_DISABLED",
  "BACKUP_EXPORTED",
  "BACKUP_IMPORTED",
  "CREDENTIAL_CREATED",
  "CREDENTIAL_UPDATED",
  "CREDENTIAL_DELETED",
  "NOTE_CREATED",
  "NOTE_UPDATED",
  "NOTE_DELETED",
] as const;

export type SecurityEventType = (typeof SECURITY_EVENT_TYPES)[number];

export interface ISecurityEvent extends Document {
  userId: Types.ObjectId | null;
  eventType: SecurityEventType;
  ipHash: string;
  userAgent: string;
  metadata?: Record<string, string | number | boolean>;
  createdAt: Date;
}

const SecurityEventSchema = new Schema<ISecurityEvent>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    eventType: {
      type: String,
      enum: SECURITY_EVENT_TYPES,
      required: true,
    },
    ipHash: {
      type: String,
      default: "unknown",
    },
    userAgent: {
      type: String,
      default: "unknown",
      maxlength: 300,
    },
    metadata: {
      type: Schema.Types.Mixed,
      default: undefined,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  { timestamps: false }
);

SecurityEventSchema.index({ userId: 1, createdAt: -1 });

export const SecurityEvent: Model<ISecurityEvent> =
  mongoose.models.SecurityEvent ||
  mongoose.model<ISecurityEvent>("SecurityEvent", SecurityEventSchema);

