import mongoose, { Schema, type Document } from "mongoose";

export interface ISocialAccount extends Document {
  accountId: string;
  platform: string;
  name: string;
  owner: string;
  username: string;
  profileUrl: string;
  messengerUrl?: string;
  status: string;
  unreadCount: number;
  accentColor: string;
  lastSyncedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const SocialAccountSchema = new Schema<ISocialAccount>(
  {
    accountId: { type: String, required: true, unique: true },
    platform: { type: String, required: true },
    name: { type: String, required: true },
    owner: { type: String, default: "Yeasin Munshi" },
    username: { type: String, default: "" },
    profileUrl: { type: String, required: true },
    messengerUrl: { type: String, default: "" },
    status: { type: String, default: "Standby" },
    unreadCount: { type: Number, default: 0 },
    accentColor: { type: String, default: "#1877F2" },
    lastSyncedAt: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

export const SocialAccountModel =
  mongoose.models.SocialAccount || mongoose.model<ISocialAccount>("SocialAccount", SocialAccountSchema);
