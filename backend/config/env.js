function origins() {
  return (process.env.ALLOWED_ORIGINS || "http://localhost:5173")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

module.exports = {
  port: Number(process.env.PORT || 5000),
  jwtSecret: process.env.JWT_SECRET || "dev-secret",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  osrmBaseUrl: (process.env.OSRM_BASE_URL || "https://router.project-osrm.org").replace(/\/$/, ""),
  vapid: {
    publicKey: process.env.VAPID_PUBLIC_KEY || "",
    privateKey: process.env.VAPID_PRIVATE_KEY || "",
    email: process.env.VAPID_EMAIL || "mailto:admin@routesense.local",
  },
  stopDetection: {
    radiusMeters: Number(process.env.RADIUS_METERS || 75),
    sustainTimeMs: Number(process.env.SUSTAIN_TIME_MS || 3000),
    leaveRadiusMeters: Number(process.env.LEAVE_RADIUS_METERS || 80),
  },
  origins,
};
