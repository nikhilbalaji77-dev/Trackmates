const axios = require("axios");
const { osrmBaseUrl } = require("../config/env");
const { haversineMeters } = require("../utils/geo");

const cache = new Map();
const CACHE_MS = 15000;
const etaSmoothed = new Map();

function cacheKey(from, to) {
  return `${from.lat.toFixed(5)},${from.lng.toFixed(5)}->${to.lat.toFixed(5)},${to.lng.toFixed(5)}`;
}

async function osrmDurationMinutes(from, to) {
  const key = cacheKey(from, to);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.minutes;

  const coords = `${from.lng},${from.lat};${to.lng},${to.lat}`;
  const url = `${osrmBaseUrl}/route/v1/driving/${coords}?overview=false`;
  try {
    const { data } = await axios.get(url, { timeout: 4000 });
    const seconds = data?.routes?.[0]?.duration;
    if (typeof seconds !== "number") throw new Error("No OSRM duration");
    const minutes = Math.max(0, seconds / 60);
    cache.set(key, { minutes, at: Date.now() });
    return minutes;
  } catch {
    return null;
  }
}

function historicalMinutes(route, fromStopIndex, toStopIndex) {
  if (!route?.segStats?.length || toStopIndex <= fromStopIndex) return null;
  let total = 0;
  let covered = 0;
  for (let i = fromStopIndex; i < toStopIndex; i += 1) {
    const seg = route.segStats.find((s) => s.fromIndex === i && s.toIndex === i + 1);
    if (seg && seg.avgMinutes > 0) {
      total += seg.avgMinutes;
      covered += 1;
    } else if (route.stops?.[i]?.averageTravelMinutes) {
      total += route.stops[i].averageTravelMinutes;
      covered += 1;
    }
  }
  return covered ? total : null;
}

function speedBasedMinutes(from, to, speedMps) {
  const dist = haversineMeters(from, to);
  const speed = speedMps && speedMps > 1 ? speedMps : 8.3;
  return dist / speed / 60;
}

function smoothEta(key, nextMinutes) {
  const prev = etaSmoothed.get(key);
  if (prev == null) {
    etaSmoothed.set(key, nextMinutes);
    return nextMinutes;
  }
  const smoothed = prev * 0.65 + nextMinutes * 0.35;
  etaSmoothed.set(key, smoothed);
  return smoothed;
}

async function estimateEta({ from, to, speedMps, route, fromStopIndex, toStopIndex, smoothKey }) {
  let minutes = await osrmDurationMinutes(from, to);
  let source = "osrm";
  if (minutes == null) {
    minutes = historicalMinutes(route, fromStopIndex, toStopIndex);
    source = "historical";
  }
  if (minutes == null) {
    minutes = speedBasedMinutes(from, to, speedMps);
    source = "speed";
  }
  if (smoothKey) minutes = smoothEta(smoothKey, minutes);
  return { minutes: Math.max(0, Number(minutes.toFixed(1))), source };
}

function updateSegmentStat(route, fromIndex, toIndex, minutes) {
  if (!route.segStats) route.segStats = [];
  let seg = route.segStats.find((s) => s.fromIndex === fromIndex && s.toIndex === toIndex);
  if (!seg) {
    seg = { fromIndex, toIndex, avgMinutes: minutes, samples: 1 };
    route.segStats.push(seg);
  } else {
    const n = seg.samples || 0;
    seg.avgMinutes = (seg.avgMinutes * n + minutes) / (n + 1);
    seg.samples = n + 1;
  }
}

module.exports = { estimateEta, osrmDurationMinutes, updateSegmentStat, smoothEta };
