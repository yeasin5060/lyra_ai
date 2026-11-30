import mongoose, { Schema, type Document } from "mongoose";

export interface IConversation extends Document {
  userQuery: string;
  assistantReply: string;
  modelUsed: string;
  language: string;
  executedTools: Array<{ name: string; summary: string }>;
  latencyMs: number;
  createdAt: Date;
}

const ConversationSchema = new Schema<IConversation>(
  {
    userQuery: { type: String, required: true },
    assistantReply: { type: String, required: true },
    modelUsed: { type: String, default: "lyra-autonomous-agent" },
    language: { type: String, default: "bn" },
    executedTools: [{ name: String, summary: String }],
    latencyMs: { type: Number, default: 0 }
  },
  { timestamps: true }
);

export const ConversationModel =
  mongoose.models.Conversation || mongoose.model<IConversation>("Conversation", ConversationSchema);
