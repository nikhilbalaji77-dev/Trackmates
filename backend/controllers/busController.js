const Bus = require("../models/Bus");
const User = require("../models/User");
const { asyncHandler, requireFields } = require("../middleware/errorHandler");

function populateBus(q) {
  return q.populate("driver", "name username phone").populate("route", "name");
}

exports.list = asyncHandler(async (req, res) => {
  const buses = await populateBus(Bus.find().sort({ name: 1 }));
  res.json({ buses });
});

exports.create = asyncHandler(async (req, res) => {
  requireFields(req.body, ["name", "numberPlate"]);
  const bus = await Bus.create({
    name: req.body.name,
    numberPlate: req.body.numberPlate,
    capacity: req.body.capacity || 40,
    driver: req.body.driver || null,
    route: req.body.route || null,
    isActive: req.body.isActive !== false,
  });
  if (req.body.driver) {
    await User.findByIdAndUpdate(req.body.driver, { assignedBus: bus._id });
  }
  res.status(201).json({ bus: await populateBus(Bus.findById(bus._id)) });
});

exports.update = asyncHandler(async (req, res) => {
  const prev = await Bus.findById(req.params.id);
  if (!prev) return res.status(404).json({ message: "Bus not found" });
  const fields = ["name", "numberPlate", "capacity", "driver", "route", "isActive"];
  fields.forEach((f) => {
    if (req.body[f] !== undefined) prev[f] = req.body[f];
  });
  await prev.save();
  if (req.body.driver) {
    await User.updateMany({ assignedBus: prev._id, role: "driver" }, { assignedBus: null });
    await User.findByIdAndUpdate(req.body.driver, { assignedBus: prev._id });
  }
  res.json({ bus: await populateBus(Bus.findById(prev._id)) });
});

exports.remove = asyncHandler(async (req, res) => {
  const bus = await Bus.findByIdAndDelete(req.params.id);
  if (!bus) return res.status(404).json({ message: "Bus not found" });
  await User.updateMany({ assignedBus: bus._id }, { assignedBus: null });
  res.json({ ok: true });
});
