import mongoose from "mongoose";

const MONGODB_URI = process.env.MONGODB_URI || "";

let connectPromise = null;

export async function connectMongo() {
  if (!MONGODB_URI) {
    console.warn("MongoDB not configured: missing MONGODB_URI");
    return null;
  }

  if (mongoose.connection?.readyState === 1) return mongoose.connection;
  if (connectPromise) return connectPromise;

  connectPromise = mongoose
    .connect(MONGODB_URI, {
      autoIndex: true,
      serverSelectionTimeoutMS: 10_000,
    })
    .then((m) => m.connection)
    .catch((err) => {
      connectPromise = null;
      throw err;
    });

  return connectPromise;
}
