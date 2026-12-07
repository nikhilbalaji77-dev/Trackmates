const mongoose = require("mongoose");

const missedBusReportSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    originalBus: { type: mongoose.Schema.Types.ObjectId, ref: "Bus" },
    recommendedBus: { type: mongoose.Schema.Types.ObjectId, ref: "Bus", default: null },
    recommendedStop: { type: mongoose.Schema.Types.ObjectId, ref: "Stop", default: null },
    etaMinutes: Number,
    reason: String,
    accepted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model("MissedBusReport", missedBusReportSchema);
