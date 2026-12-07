const mongoose = require("mongoose");

const assignmentSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    bus: { type: mongoose.Schema.Types.ObjectId, ref: "Bus", required: true },
    stop: { type: mongoose.Schema.Types.ObjectId, ref: "Stop", required: true },
    notificationPreferences: {
      enabled: { type: Boolean, default: true },
      proximityMinutes: { type: Number, default: 10 },
      proximityMeters: { type: Number, default: 1000 },
      arrivalAlert: { type: Boolean, default: true },
    },
    redirect: {
      active: { type: Boolean, default: false },
      bus: { type: mongoose.Schema.Types.ObjectId, ref: "Bus", default: null },
      stop: { type: mongoose.Schema.Types.ObjectId, ref: "Stop", default: null },
      etaMinutes: { type: Number, default: null },
      acceptedAt: { type: Date, default: null },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("StudentAssignment", assignmentSchema);
