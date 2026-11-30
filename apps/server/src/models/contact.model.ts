import mongoose, { Schema, type Document } from "mongoose";

export interface IContact extends Document {
  name: string;
  nameBangla: string;
  phone: string;
  relationship?: string;
  avatarLetter?: string;
  color?: string;
  isFavorite: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ContactSchema = new Schema<IContact>(
  {
    name: { type: String, required: true },
    nameBangla: { type: String, default: "" },
    phone: { type: String, required: true },
    relationship: { type: String, default: "General" },
    avatarLetter: { type: String, default: "" },
    color: { type: String, default: "#10B981" },
    isFavorite: { type: Boolean, default: false }
  },
  { timestamps: true }
);

export const ContactModel = mongoose.models.Contact || mongoose.model<IContact>("Contact", ContactSchema);
