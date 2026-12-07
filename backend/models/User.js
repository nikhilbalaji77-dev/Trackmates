const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    username: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    email: { type: String, trim: true, lowercase: true },
    phone: { type: String, trim: true },
    role: { type: String, enum: ["admin", "driver", "student"], required: true },
    assignedBus: { type: mongoose.Schema.Types.ObjectId, ref: "Bus", default: null },
    isActive: { type: Boolean, default: true },
    pushSubscriptions: [
      {
        endpoint: String,
        keys: { p256dh: String, auth: String },
      },
    ],
  },
  { timestamps: true }
);

userSchema.pre("save", async function hashPassword(next) {
  if (!this.isModified("password")) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

userSchema.methods.comparePassword = function comparePassword(plain) {
  return bcrypt.compare(plain, this.password);
};

userSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id,
    name: this.name,
    username: this.username,
    email: this.email,
    phone: this.phone,
    role: this.role,
    assignedBus: this.assignedBus,
    isActive: this.isActive,
  };
};

module.exports = mongoose.model("User", userSchema);
