const turf = require("@turf/turf");
const { stopDetection } = require("../config/env");
const StopEvent = require("../models/StopEvent");
const Route = require("../models/Route");
const { getIo } = require("../sockets/io");
const { tripRoom } = require("../utils/rooms");
const { updateSegmentStat } = require("./etaService");
const { notifyStopArrival } = require("./notificationService");

const tripState = new Map();

function point(loc) {
  return turf.point([loc.lng, loc.lat]);
}

async function recordEvent({ trip, stop, status, message, location, source, etaMinutes }) {
  const event = await StopEvent.create({
    trip: trip._id,
    bus: trip.bus._id || trip.bus,
    driver: trip.driver._id || trip.driver,
    stop: stop?._id || null,
    stopIndex: stop?.sequence ?? trip.currentStopIndex,
    stopName: stop?.name || "",
    status,
    message,
    timestamp: new Date(),
    location,
    source: source || "gps",
    etaMinutes,
  });
  trip.events.push(event._id);
  await trip.save();
  const io = getIo();
  if (io) {
    const payload = event.toObject();
    io.to(tripRoom(trip._id)).emit(status === "ARRIVED" ? "trip:stop_arrived" : "trip:stop_left", payload);
    io.to("admins").emit("admin:event", payload);
  }
  if (status === "ARRIVED") {
    await notifyStopArrival(trip, stop);
  }
  return event;
}

async function processLocation(trip, location, populatedStops) {
  const stops = populatedStops || [];
  if (!stops.length) return { arrived: false };

  const idx = Math.min(trip.currentStopIndex || 0, stops.length - 1);
  const current = stops[idx];
  const from = point(location);
  const to = turf.point([current.longitude, current.latitude]);
  const distance = turf.distance(from, to, { units: "meters" });

  let state = tripState.get(String(trip._id));
  if (!state) {
    state = { insideSince: null, arrived: false, segmentEnteredAt: Date.now() };
    tripState.set(String(trip._id), state);
  }

  const now = Date.now();
  if (distance <= stopDetection.radiusMeters) {
    if (!state.insideSince) state.insideSince = now;
    if (!state.arrived && now - state.insideSince >= stopDetection.sustainTimeMs) {
      state.arrived = true;
      const dwellMin = state.segmentEnteredAt
        ? (now - state.segmentEnteredAt) / 60000
        : current.averageTravelMinutes;
      if (idx > 0) {
        const routeDoc = await Route.findById(trip.route._id || trip.route);
        if (routeDoc) {
          updateSegmentStat(routeDoc, idx - 1, idx, dwellMin);
          await routeDoc.save();
        }
      }
      await recordEvent({
        trip,
        stop: current,
        status: "ARRIVED",
        message: `${trip.bus.name || "Bus"} arrived at ${current.name}`,
        location: { lat: location.lat, lng: location.lng },
        source: "auto-detect",
      });
    }
  } else {
    state.insideSince = null;
  }

  if (state.arrived && distance >= stopDetection.leaveRadiusMeters) {
    await recordEvent({
      trip,
      stop: current,
      status: "LEFT",
      message: `${trip.bus.name || "Bus"} left ${current.name}`,
      location: { lat: location.lat, lng: location.lng },
      source: "auto-detect",
    });
    trip.currentStopIndex = Math.min(idx + 1, stops.length - 1);
    await trip.save();
    state.arrived = false;
    state.insideSince = null;
    state.segmentEnteredAt = now;
  }

  return { distance, arrived: state.arrived };
}

function clearTripState(tripId) {
  tripState.delete(String(tripId));
}

module.exports = { processLocation, recordEvent, clearTripState };
