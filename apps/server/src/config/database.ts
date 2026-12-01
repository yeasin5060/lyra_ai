import mongoose from "mongoose";
import { MongoClient } from "mongodb";
import { env } from "./env.js";
import { dbStoreService } from "../modules/database/db-store.service.js";

export const mongoClient = new MongoClient(env.DATABASE_URL);

export async function connectDatabase() {
  try {
    await mongoClient.connect();
    await mongoose.connect(env.DATABASE_URL);
    await dbStoreService.onMongoConnected();
    console.log("LYRA MongoDB connected & synced");
  } catch (error) {
    console.warn("⚠️ LYRA MongoDB not reachable yet. Server starting with persistent local store.");
  }
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
  await mongoClient.close();
}
