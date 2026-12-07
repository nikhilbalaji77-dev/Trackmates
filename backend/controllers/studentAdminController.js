const Papa = require("papaparse");
const User = require("../models/User");
const StudentAssignment = require("../models/StudentAssignment");
const { asyncHandler, requireFields } = require("../middleware/errorHandler");

exports.list = asyncHandler(async (req, res) => {
  const students = await User.find({ role: "student" }).sort({ name: 1 });
  res.json({ students: students.map((s) => s.toSafeJSON()) });
});

exports.create = asyncHandler(async (req, res) => {
  requireFields(req.body, ["name", "username", "password"]);
  const student = await User.create({
    name: req.body.name,
    username: String(req.body.username).toLowerCase().trim(),
    password: req.body.password,
    email: req.body.email,
    phone: req.body.phone,
    role: "student",
  });
  res.status(201).json({ student: student.toSafeJSON() });
});

exports.update = asyncHandler(async (req, res) => {
  const student = await User.findOne({ _id: req.params.id, role: "student" }).select("+password");
  if (!student) return res.status(404).json({ message: "Student not found" });
  ["name", "username", "email", "phone", "isActive"].forEach((f) => {
    if (req.body[f] !== undefined) student[f] = req.body[f];
  });
  if (req.body.password) student.password = req.body.password;
  await student.save();
  res.json({ student: student.toSafeJSON() });
});

exports.remove = asyncHandler(async (req, res) => {
  const student = await User.findOneAndDelete({ _id: req.params.id, role: "student" });
  if (!student) return res.status(404).json({ message: "Student not found" });
  await StudentAssignment.deleteOne({ student: student._id });
  res.json({ ok: true });
});

exports.bulkUpload = asyncHandler(async (req, res) => {
  const csv = req.body.csv;
  if (!csv) return res.status(400).json({ message: "csv text is required" });
  const parsed = Papa.parse(csv, { header: true, skipEmptyLines: true });
  const created = [];
  const errors = [];
  for (const row of parsed.data) {
    try {
      const username = String(row.username || "").toLowerCase().trim();
      if (!row.name || !username) throw new Error("name and username required");
      const exists = await User.findOne({ username });
      if (exists) throw new Error("username exists");
      const student = await User.create({
        name: row.name,
        username,
        password: row.password || "student123",
        email: row.email,
        phone: row.phone,
        role: "student",
      });
      created.push(student.toSafeJSON());
    } catch (err) {
      errors.push({ row, message: err.message });
    }
  }
  res.json({ created, errors });
});
