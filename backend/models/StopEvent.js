const mongoose = require("mongoose");

const stopEventSchema = new mongoose.Schema(
  {
    trip: { type: mongoose.Schema.Types.ObjectId, ref: "Trip" },
    bus: { type: mongoose.Schema.Types.ObjectId, ref: "Bus" },
    driver: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    stop: { type: mongoose.Schema.Types.ObjectId, ref: "Stop", default: null },
    stopIndex: { type: Number, default: null },
    stopName: { type: String, default: "" },
    status: { type: String, enum: ["ARRIVED", "LEFT", "SOS"], required: true },
    message: { type: String, default: "" },
    timestamp: { type: Date, default: Date.now },
    location: {
      lat: Number,
      lng: Number,
    },
    source: { type: String, default: "gps" },
    etaMinutes: { type: Number, default: null },
  },
  { timestamps: true }
);

stopEventSchema.index({ timestamp: -1 });
stopEventSchema.index({ trip: 1, timestamp: -1 });

module.exports = mongoose.model("StopEvent", stopEventSchema);
