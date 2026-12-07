const { getIo } = require("../sockets/io");

const liveVisitors = { admin: new Set(), student: new Set(), public: new Set(), driver: new Set() };

function trackVisitor(socket, role) {
  const bucket = liveVisitors[role] || liveVisitors.public;
  bucket.add(socket.id);
  socket.on("disconnect", () => bucket.delete(socket.id));
  emitVisitorStats();
}

function emitVisitorStats() {
  const io = getIo();
  if (!io) return;
  io.emit("stats:live_visitors", {
    admin: liveVisitors.admin.size,
    student: liveVisitors.student.size,
    driver: liveVisitors.driver.size,
    public: liveVisitors.public.size,
  });
}

function tripRoom(tripId) {
  return `trip:${tripId}`;
}

function busRoom(busId) {
  return `bus:${busId}`;
}

module.exports = { trackVisitor, emitVisitorStats, tripRoom, busRoom };
