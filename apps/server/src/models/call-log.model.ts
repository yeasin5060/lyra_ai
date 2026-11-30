import mongoose, { Schema, type Document } from "mongoose";

export interface ICallLog extends Document {
  caller: string;
  contactName: string;
  phoneNumber: string;
  status: "dialing" | "connected" | "ended" | "missed";
  durationSeconds: number;
  method: string;
  createdAt: Date;
}

const CallLogSchema = new Schema<ICallLog>(
  {
    caller: { type: String, default: "স্যার" },
    contactName: { type: String, required: true },
    phoneNumber: { type: String, required: true },
    status: { type: String, default: "connected" },
    durationSeconds: { type: Number, default: 0 },
    method: { type: String, default: "adb-call" }
  },
  { timestamps: true }
);

export const CallLogModel = mongoose.models.CallLog || mongoose.model<ICallLog>("CallLog", CallLogSchema);
