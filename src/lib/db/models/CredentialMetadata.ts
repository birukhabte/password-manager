import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import type { IEncryptedEnvelope } from "./User";
import { EncryptedEnvelopeSchema } from "./Vault";

export interface ICredentialMetadata extends Document {
  userId: Types.ObjectId;
  categoryId: Types.ObjectId | null;
  isFavorite: boolean;
  encryptedPayload: IEncryptedEnvelope;
  createdAt: Date;
  updatedAt: Date;
}

const CredentialMetadataSchema = new Schema<ICredentialMetadata>(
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

CredentialMetadataSchema.index({ userId: 1, updatedAt: -1 });
CredentialMetadataSchema.index({ userId: 1, categoryId: 1 });
CredentialMetadataSchema.index({ userId: 1, isFavorite: 1 });

export const CredentialMetadata: Model<ICredentialMetadata> =
  mongoose.models.CredentialMetadata ||
  mongoose.model<ICredentialMetadata>("CredentialMetadata", CredentialMetadataSchema);

