const mongoose = require("mongoose");

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URL);
    console.log("MongoDB connected successfully");
  } catch (err) {
    console.error("MongoDB connection failed.", err);
    process.exit(1);
  }
};

module.exports = connectDB;

const mongoose = require("mongoose");

let connectionPromise = null;

const connectDB = async () => {
  try {
    if (mongoose.connection.readyState === 1) {
      return mongoose.connection;
    }

    if (!process.env.MONGO_URL) {
      throw new Error("MONGO_URL is not defined");
    }

    if (!connectionPromise) {
      connectionPromise = mongoose
        .connect(process.env.MONGO_URL, {
          maxPoolSize: 5,
          serverSelectionTimeoutMS: 5000,
        })
        .catch((error) => {
          connectionPromise = null;
          throw error;
        });
    }

    await connectionPromise;

    console.log("MongoDB connected successfully");

    return mongoose.connection;
  } catch (error) {
    console.error("MongoDB connection failed:", error);
    throw error;
  }
};

module.exports = connectDB;
