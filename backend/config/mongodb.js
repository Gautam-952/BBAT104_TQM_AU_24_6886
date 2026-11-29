import mongoose from "mongoose";

let memoryServer = null;

const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  mongoose.connection.on("connected", () => {
    console.log("Database Connected");
  });

  const configuredUri = process.env.MONGODB_URI?.trim();
  const useMemory = process.env.USE_IN_MEMORY_DB === "true";

  if (configuredUri && !useMemory) {
    try {
      await mongoose.connect(configuredUri, {
        dbName: process.env.MONGODB_DB || "arogyacare_hms",
        serverSelectionTimeoutMS: 5000,
      });
      return mongoose.connection;
    } catch (err) {
      console.warn(
        "Configured MONGODB_URI unreachable, falling back to in-memory MongoDB:",
        err.message
      );
    }
  }

  const { MongoMemoryServer } = await import("mongodb-memory-server");
  memoryServer = await MongoMemoryServer.create();
  const memUri = memoryServer.getUri();
  await mongoose.connect(memUri, { dbName: "arogyacare_hms" });
  console.log("Connected to in-memory MongoDB instance");
  return mongoose.connection;
};

export const disconnectDB = async () => {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
};

export default connectDB;
