const mongoose = require("mongoose");

const stopSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    latitude: { type: Number, required: true },
    longitude: { type: Number, required: true },
    sequence: { type: Number, default: 0 },
    route: { type: mongoose.Schema.Types.ObjectId, ref: "Route", required: true },
    averageTravelMinutes: { type: Number, default: 5 },
  },
  { timestamps: true }
);

stopSchema.index({ route: 1, sequence: 1 });

module.exports = mongoose.model("Stop", stopSchema);
