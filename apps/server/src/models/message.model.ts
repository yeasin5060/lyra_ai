import mongoose, { Schema, type Document } from "mongoose";

export interface IMessage extends Document {
  platform: string;
  platformName: string;
  senderName: string;
  senderRole?: string;
  messageText: string;
  timeAgo: string;
  timeShort?: string;
  priority: "high" | "normal";
  read: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const MessageSchema = new Schema<IMessage>(
  {
    platform: { type: String, required: true },
    platformName: { type: String, required: true },
    senderName: { type: String, required: true },
    senderRole: { type: String, default: "" },
    messageText: { type: String, required: true },
    timeAgo: { type: String, default: "এখনই" },
    timeShort: { type: String, default: "১০:০০" },
    priority: { type: String, enum: ["high", "normal"], default: "normal" },
    read: { type: Boolean, default: false }
  },
  { timestamps: true }
);

export const MessageModel = mongoose.models.Message || mongoose.model<IMessage>("Message", MessageSchema);
