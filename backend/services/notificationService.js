const webpush = require("web-push");
const { vapid } = require("../config/env");
const User = require("../models/User");
const StudentAssignment = require("../models/StudentAssignment");
const { haversineMeters } = require("../utils/geo");

let configured = false;

function configurePush() {
  if (configured) return true;
  if (!vapid.publicKey || !vapid.privateKey || vapid.publicKey.includes("Fake")) {
    return false;
  }
  try {
    webpush.setVapidDetails(vapid.email, vapid.publicKey, vapid.privateKey);
    configured = true;
    return true;
  } catch (err) {
    console.warn("[RouteSense AI] Web Push not configured:", err.message);
    return false;
  }
}

async function sendToUser(user, payload) {
  if (!configurePush() || !user?.pushSubscriptions?.length) return;
  const body = JSON.stringify(payload);
  const remaining = [];
  for (const sub of user.pushSubscriptions) {
    if (!sub.endpoint) continue;
    try {
      await webpush.sendNotification(
        { endpoint: sub.endpoint, keys: sub.keys },
        body
      );
      remaining.push(sub);
    } catch (err) {
      if (err.statusCode !== 410 && err.statusCode !== 404) remaining.push(sub);
    }
  }
  if (remaining.length !== user.pushSubscriptions.length) {
    user.pushSubscriptions = remaining;
    await user.save();
  }
}

async function notifyProximity(trip, location, etaByStop) {
  const busId = trip.bus._id || trip.bus;
  const assignments = await StudentAssignment.find({
    $or: [{ bus: busId }, { "redirect.bus": busId, "redirect.active": true }],
  }).populate("student stop");

  for (const a of assignments) {
    if (!a.notificationPreferences?.enabled) continue;
    const stop = a.redirect?.active && a.redirect.stop ? a.redirect.stop : a.stop;
    if (!stop) continue;
    const eta = etaByStop[String(stop._id)];
    const dist = haversineMeters(location, { lat: stop.latitude, lng: stop.longitude });
    const minutesOk =
      eta != null && eta <= (a.notificationPreferences.proximityMinutes || 10);
    const metersOk = dist <= (a.notificationPreferences.proximityMeters || 1000);
    if (!minutesOk && !metersOk) continue;
    if (a._lastProximityAt && Date.now() - a._lastProximityAt < 120000) continue;
    a._lastProximityAt = Date.now();
    await sendToUser(a.student, {
      title: "RouteSense AI",
      body: `🚌 Your bus is approximately ${Math.max(1, Math.round(eta || dist / 500))} minutes away.`,
      type: "proximity",
    });
  }
}

async function notifyStopArrival(trip, stop) {
  const busId = trip.bus._id || trip.bus;
  const assignments = await StudentAssignment.find({
    $or: [{ bus: busId, stop: stop._id }, { "redirect.bus": busId, "redirect.stop": stop._id, "redirect.active": true }],
  }).populate("student");
  for (const a of assignments) {
    if (!a.notificationPreferences?.enabled || !a.notificationPreferences?.arrivalAlert) continue;
    await sendToUser(a.student, {
      title: "RouteSense AI",
      body: `📍 Your bus has arrived at ${stop.name}.`,
      type: "arrival",
    });
  }
}

async function notifySos(bus, location) {
  const admins = await User.find({ role: "admin", isActive: true });
  const payload = {
    title: "RouteSense AI",
    body: `🚨 Emergency alert from ${bus.name}.`,
    type: "sos",
    location,
  };
  await Promise.all(admins.map((a) => sendToUser(a, payload)));
}

module.exports = { sendToUser, notifyProximity, notifyStopArrival, notifySos, configurePush };
