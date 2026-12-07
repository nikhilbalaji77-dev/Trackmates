const Trip = require("../models/Trip");
const StudentAssignment = require("../models/StudentAssignment");
const MissedBusReport = require("../models/MissedBusReport");
const { estimateEta } = require("./etaService");

function stopOnRoute(route, targetStopId) {
  const stops = route.stops || [];
  const idx = stops.findIndex((s) => String(s._id) === String(targetStopId));
  return { idx, stop: idx >= 0 ? stops[idx] : null };
}

/**
 * RouteSense Intelligent Missed-Bus Recovery
 * Scoring: active trip required, stop not passed required,
 * same route high priority, lowest ETA high priority.
 */
async function recommendAlternative(studentId) {
  const assignment = await StudentAssignment.findOne({ student: studentId })
    .populate("bus stop")
    .populate({ path: "bus", populate: { path: "route" } });
  if (!assignment) {
    const err = new Error("No assignment found");
    err.status = 404;
    throw err;
  }

  const studentStop = assignment.stop;
  const originalBus = assignment.bus;
  const originalRouteId = originalBus?.route?._id || originalBus?.route;

  const trips = await Trip.find({ status: "ONGOING" })
    .populate("bus")
    .populate({
      path: "route",
      populate: { path: "stops" },
    });

  const candidates = [];
  for (const trip of trips) {
    if (String(trip.bus._id) === String(originalBus._id)) continue;
    const { idx, stop } = stopOnRoute(trip.route, studentStop._id);
    if (idx < 0 || !stop) continue;
    if (trip.currentStopIndex > idx) continue;

    const loc = trip.lastLocation;
    if (!loc) continue;

    const eta = await estimateEta({
      from: { lat: loc.lat, lng: loc.lng },
      to: { lat: stop.latitude, lng: stop.longitude },
      speedMps: loc.speed || 8,
      route: trip.route,
      fromStopIndex: trip.currentStopIndex,
      toStopIndex: idx,
      smoothKey: `missed:${trip._id}:${stop._id}`,
    });

    const sameRoute = String(trip.route._id) === String(originalRouteId);
    const score = (sameRoute ? 100 : 0) + Math.max(0, 50 - eta.minutes);
    candidates.push({
      trip,
      bus: trip.bus,
      stop,
      etaMinutes: eta.minutes,
      sameRoute,
      score,
    });
  }

  candidates.sort((a, b) => b.score - a.score);
  const best = candidates[0] || null;

  const report = await MissedBusReport.create({
    student: studentId,
    originalBus: originalBus._id,
    recommendedBus: best?.bus._id || null,
    recommendedStop: best?.stop._id || null,
    etaMinutes: best?.etaMinutes,
    reason: best
      ? `sameRoute=${best.sameRoute}; eta=${best.etaMinutes}; score=${best.score.toFixed(1)}`
      : "No eligible active trip serving this stop",
  });

  if (!best) {
    return { found: false, message: "No alternative bus is currently available.", reportId: report._id };
  }

  assignment.redirect = {
    active: false,
    bus: best.bus._id,
    stop: best.stop._id,
    etaMinutes: best.etaMinutes,
    acceptedAt: null,
  };
  await assignment.save();

  return {
    found: true,
    bus: best.bus.name,
    busId: best.bus._id,
    stop: best.stop.name,
    stopId: best.stop._id,
    etaMinutes: best.etaMinutes,
    sameRoute: best.sameRoute,
    reason: report.reason,
    reportId: report._id,
    feature: "RouteSense Intelligent Missed-Bus Recovery",
  };
}

async function acceptRedirect(studentId) {
  const assignment = await StudentAssignment.findOne({ student: studentId });
  if (!assignment?.redirect?.bus) {
    const err = new Error("No recommendation to accept");
    err.status = 400;
    throw err;
  }
  assignment.redirect.active = true;
  assignment.redirect.acceptedAt = new Date();
  await assignment.save();
  await MissedBusReport.findOneAndUpdate(
    { student: studentId },
    { accepted: true },
    { sort: { createdAt: -1 } }
  );
  return assignment.redirect;
}

async function cancelRedirect(studentId) {
  const assignment = await StudentAssignment.findOne({ student: studentId });
  if (!assignment) {
    const err = new Error("No assignment found");
    err.status = 404;
    throw err;
  }
  assignment.redirect = { active: false, bus: null, stop: null, etaMinutes: null, acceptedAt: null };
  await assignment.save();
  return { cancelled: true };
}

module.exports = { recommendAlternative, acceptRedirect, cancelRedirect };
