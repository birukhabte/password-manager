import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import type { IEncryptedEnvelope } from "./User";
import { EncryptedEnvelopeSchema } from "./Vault";

export interface ISecureNote extends Document {
  userId: Types.ObjectId;
  categoryId: Types.ObjectId | null;
  isFavorite: boolean;
  encryptedPayload: IEncryptedEnvelope;
  createdAt: Date;
  updatedAt: Date;
}

const SecureNoteSchema = new Schema<ISecureNote>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: "Category",
      default: null,
      index: true,
    },
    isFavorite: {
      type: Boolean,
      default: false,
      index: true,
    },
    encryptedPayload: {
      type: EncryptedEnvelopeSchema,
      required: true,
    },
  },
  { timestamps: true }
);

SecureNoteSchema.index({ userId: 1, updatedAt: -1 });

export const SecureNote: Model<ISecureNote> =
  mongoose.models.SecureNote ||
  mongoose.model<ISecureNote>("SecureNote", SecureNoteSchema);

