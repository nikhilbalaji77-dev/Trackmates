const Trip = require("../models/Trip");
const Bus = require("../models/Bus");
const Stop = require("../models/Stop");
const { estimateEta } = require("./etaService");
const { processLocation } = require("./stopDetectionService");
const { notifyProximity } = require("./notificationService");
const { getIo } = require("../sockets/io");
const { tripRoom, busRoom } = require("../utils/rooms");

async function applyLocationUpdate({ tripId, driverId, lat, lng, speed, heading, timestamp, source }) {
  const trip = await Trip.findById(tripId).populate("bus route");
  if (!trip || trip.status !== "ONGOING") {
    const err = new Error("Trip is not active");
    err.status = 400;
    throw err;
  }
  if (driverId && String(trip.driver) !== String(driverId)) {
    const err = new Error("You can only update your own trip");
    err.status = 403;
    throw err;
  }

  const location = {
    lat: Number(lat),
    lng: Number(lng),
    speed: speed == null ? null : Number(speed),
    heading: heading == null ? null : Number(heading),
    timestamp: timestamp ? new Date(timestamp) : new Date(),
  };

  trip.lastLocation = location;
  if (trip.locations.length > 5000) trip.locations.shift();
  trip.locations.push(location);
  await trip.save();

  await Bus.findByIdAndUpdate(trip.bus._id || trip.bus, { lastKnownLocation: location });

  const stops = await Stop.find({ route: trip.route._id || trip.route }).sort({ sequence: 1 });
  await processLocation(trip, location, stops);

  const etaByStop = {};
  for (const stop of stops) {
    const eta = await estimateEta({
      from: { lat: location.lat, lng: location.lng },
      to: { lat: stop.latitude, lng: stop.longitude },
      speedMps: location.speed,
      route: { ...trip.route.toObject?.() || trip.route, stops },
      fromStopIndex: trip.currentStopIndex,
      toStopIndex: stop.sequence,
      smoothKey: `${trip._id}:${stop._id}`,
    });
    etaByStop[String(stop._id)] = eta.minutes;
  }
  trip.etaByStop = etaByStop;
  await trip.save();

  const io = getIo();
  const locPayload = {
    tripId: trip._id,
    busId: trip.bus._id,
    busName: trip.bus.name,
    location,
    status: trip.status,
    currentStopIndex: trip.currentStopIndex,
    source: source || "gps",
  };
  if (io) {
    io.to(tripRoom(trip._id)).emit("trip:location_update", locPayload);
    io.to(busRoom(trip.bus._id)).emit("trip:location_update", locPayload);
    io.to("admins").emit("trip:location_update", locPayload);
    io.to("public").emit("trip:location_update", locPayload);
    io.to(tripRoom(trip._id)).emit("trip:eta_update", {
      tripId: trip._id,
      etaByStop,
    });
  }

  await notifyProximity(trip, location, etaByStop);
  return { location, etaByStop, currentStopIndex: trip.currentStopIndex };
}

module.exports = { applyLocationUpdate };
