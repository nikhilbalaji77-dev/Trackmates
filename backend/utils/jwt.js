function signToken(user) {
  const jwt = require("jsonwebtoken");
  const { jwtSecret, jwtExpiresIn } = require("../config/env");
  return jwt.sign({ id: user._id, role: user.role, username: user.username }, jwtSecret, {
    expiresIn: jwtExpiresIn,
  });
}

module.exports = { signToken };
