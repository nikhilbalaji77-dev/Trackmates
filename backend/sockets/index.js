const jwt = require("jsonwebtoken");
const { jwtSecret } = require("../config/env");
const { setIo } = require("./io");
const { trackVisitor, tripRoom, busRoom } = require("../utils/rooms");
const { applyLocationUpdate } = require("../services/tripLocationService");
const Trip = require("../models/Trip");
const StudentAssignment = require("../models/StudentAssignment");

function registerSockets(io) {
  setIo(io);

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.query?.token;
    if (!token) {
      socket.data.role = "public";
      return next();
    }
    try {
      const payload = jwt.verify(token, jwtSecret);
      socket.data.userId = payload.id;
      socket.data.role = payload.role;
      next();
    } catch {
      socket.data.role = "public";
      next();
    }
  });

  io.on("connection", (socket) => {
    const role = socket.data.role || "public";
    trackVisitor(socket, role);

    if (role === "admin") {
      socket.join("admins");
      io.to("admins").emit("admin:joined", { userId: socket.data.userId });
    }
    if (role === "driver") socket.join("drivers");
    if (role === "student") socket.join("students");

    socket.on("public:subscribe", async (payload = {}) => {
      socket.join("public");
      if (payload.busId) socket.join(busRoom(payload.busId));
      if (payload.tripId) socket.join(tripRoom(payload.tripId));
    });

    socket.on("student:subscribe", async () => {
      if (role !== "student") return;
      const assignment = await StudentAssignment.findOne({ student: socket.data.userId });
      if (!assignment) return;
      const busId = assignment.redirect?.active && assignment.redirect.bus
        ? assignment.redirect.bus
        : assignment.bus;
      socket.join(busRoom(busId));
      const trip = await Trip.findOne({ bus: busId, status: "ONGOING" });
      if (trip) socket.join(tripRoom(trip._id));
    });

    socket.on("driver:subscribe", async (payload = {}) => {
      if (role !== "driver") return;
      if (payload.tripId) socket.join(tripRoom(payload.tripId));
    });

    socket.on("admin:subscribe", () => {
      if (role === "admin") socket.join("admins");
    });

    socket.on("trip:location_update", async (payload = {}) => {
      try {
        if (role !== "driver" && role !== "admin") return;
        await applyLocationUpdate({
          tripId: payload.tripId,
          driverId: role === "driver" ? socket.data.userId : undefined,
          lat: payload.lat ?? payload.latitude,
          lng: payload.lng ?? payload.longitude,
          speed: payload.speed,
          heading: payload.heading,
          timestamp: payload.timestamp,
          source: payload.source || "gps",
        });
      } catch (err) {
        socket.emit("error:location", { message: err.message });
      }
    });

    socket.on("disconnect", () => {});
  });
}

module.exports = { registerSockets };
