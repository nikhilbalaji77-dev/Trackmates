const User = require("../models/User");
const { signToken } = require("../utils/jwt");
const { asyncHandler, requireFields } = require("../middleware/errorHandler");

exports.login = asyncHandler(async (req, res) => {
  requireFields(req.body, ["username", "password"]);
  const user = await User.findOne({ username: String(req.body.username).toLowerCase().trim() }).select(
    "+password"
  );
  if (!user || !user.isActive) return res.status(401).json({ message: "Invalid credentials" });
  const ok = await user.comparePassword(req.body.password);
  if (!ok) return res.status(401).json({ message: "Invalid credentials" });
  const token = signToken(user);
  res.json({
    token,
    user: user.toSafeJSON(),
    redirect:
      user.role === "admin" ? "/admin" : user.role === "driver" ? "/driver" : "/student",
  });
});

exports.me = asyncHandler(async (req, res) => {
  const user = await req.user.populate("assignedBus");
  res.json({ user: user.toSafeJSON() });
});

exports.forgotPassword = asyncHandler(async (req, res) => {
  res.json({
    message: "Contact your RouteSense AI administrator to reset the password. Self-serve reset is disabled in this deployment.",
  });
});
