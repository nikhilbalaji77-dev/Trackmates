const mongoose = require("mongoose");

const locationSchema = new mongoose.Schema(
  {
    lat: Number,
    lng: Number,
    speed: Number,
    heading: Number,
    timestamp: Date,
  },
  { _id: false }
);

const busSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    numberPlate: { type: String, required: true, trim: true, unique: true },
    capacity: { type: Number, default: 40 },
    driver: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    route: { type: mongoose.Schema.Types.ObjectId, ref: "Route", default: null },
    isActive: { type: Boolean, default: true },
    lastKnownLocation: { type: locationSchema, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Bus", busSchema);
