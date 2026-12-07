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

const tripSchema = new mongoose.Schema(
  {
    bus: { type: mongoose.Schema.Types.ObjectId, ref: "Bus", required: true },
    driver: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    route: { type: mongoose.Schema.Types.ObjectId, ref: "Route", required: true },
    status: { type: String, enum: ["PENDING", "ONGOING", "COMPLETED"], default: "ONGOING" },
    currentStopIndex: { type: Number, default: 0 },
    startedAt: { type: Date, default: Date.now },
    endedAt: { type: Date, default: null },
    lastLocation: { type: locationSchema, default: null },
    locations: { type: [locationSchema], default: [] },
    events: [{ type: mongoose.Schema.Types.ObjectId, ref: "StopEvent" }],
    etaByStop: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

tripSchema.index({ bus: 1, status: 1 });
tripSchema.index({ status: 1, startedAt: -1 });

module.exports = mongoose.model("Trip", tripSchema);
