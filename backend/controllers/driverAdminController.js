const User = require("../models/User");
const Bus = require("../models/Bus");
const { asyncHandler, requireFields } = require("../middleware/errorHandler");

exports.list = asyncHandler(async (req, res) => {
  const drivers = await User.find({ role: "driver" }).populate("assignedBus", "name numberPlate").sort({ name: 1 });
  res.json({ drivers: drivers.map((d) => d.toSafeJSON()) });
});

exports.create = asyncHandler(async (req, res) => {
  requireFields(req.body, ["name", "username", "password"]);
  const driver = await User.create({
    name: req.body.name,
    username: String(req.body.username).toLowerCase().trim(),
    password: req.body.password,
    phone: req.body.phone,
    email: req.body.email,
    role: "driver",
    assignedBus: req.body.assignedBus || null,
  });
  if (req.body.assignedBus) {
    await Bus.findByIdAndUpdate(req.body.assignedBus, { driver: driver._id });
  }
  res.status(201).json({ driver: (await driver.populate("assignedBus")).toSafeJSON() });
});

exports.update = asyncHandler(async (req, res) => {
  const driver = await User.findOne({ _id: req.params.id, role: "driver" }).select("+password");
  if (!driver) return res.status(404).json({ message: "Driver not found" });
  ["name", "username", "phone", "email", "isActive", "assignedBus"].forEach((f) => {
    if (req.body[f] !== undefined) driver[f] = req.body[f];
  });
  if (req.body.password) driver.password = req.body.password;
  await driver.save();
  if (req.body.assignedBus) {
    await Bus.findByIdAndUpdate(req.body.assignedBus, { driver: driver._id });
  }
  res.json({ driver: (await driver.populate("assignedBus")).toSafeJSON() });
});

exports.remove = asyncHandler(async (req, res) => {
  const driver = await User.findOneAndDelete({ _id: req.params.id, role: "driver" });
  if (!driver) return res.status(404).json({ message: "Driver not found" });
  await Bus.updateMany({ driver: driver._id }, { driver: null });
  res.json({ ok: true });
});
