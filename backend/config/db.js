const mongoose = require("mongoose");

async function connectDb() {
  const uri = process.env.MONGO_URI || "mongodb://127.0.0.1:27017";
  const dbName = process.env.DB_NAME || "routesense_ai";
  mongoose.set("strictQuery", true);
  await mongoose.connect(uri, { dbName });
  console.log(`[RouteSense AI] MongoDB connected (${dbName})`);
}

module.exports = { connectDb };
