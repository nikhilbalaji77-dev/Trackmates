const mongoose = require("mongoose");

const segStatSchema = new mongoose.Schema(
  {
    fromIndex: Number,
    toIndex: Number,
    avgMinutes: { type: Number, default: 0 },
    samples: { type: Number, default: 0 },
  },
  { _id: false }
);

const routeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    geojson: { type: mongoose.Schema.Types.Mixed, default: null },
    stops: [{ type: mongoose.Schema.Types.ObjectId, ref: "Stop" }],
    segStats: { type: [segStatSchema], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Route", routeSchema);
