// Google encoded polyline (precision 5), the format Strava uses for map.summary_polyline.
// decode("...") -> [[lat, lon], ...]; encode([[lat, lon], ...]) -> "..."

export function decodePolyline(str) {
  const pts = [];
  if (!str) return pts;
  let i = 0, lat = 0, lon = 0;
  // a malformed string reads NaN, which ends the inner loop
  const next = () => {
    let shift = 0, result = 0, b;
    do { b = str.charCodeAt(i++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
    return result & 1 ? ~(result >> 1) : result >> 1;
  };
  while (i < str.length) {
    lat += next();
    if (i >= str.length) break;
    lon += next();
    pts.push([lat / 1e5, lon / 1e5]);
  }
  return pts;
}

export function encodePolyline(pts) {
  let out = "", pLat = 0, pLon = 0;
  const enc = v => {
    v = v < 0 ? ~(v << 1) : v << 1;
    let s = "";
    while (v >= 0x20) { s += String.fromCharCode((0x20 | (v & 0x1f)) + 63); v >>= 5; }
    return s + String.fromCharCode(v + 63);
  };
  for (const p of pts || []) {
    const lat = Math.round(p[0] * 1e5), lon = Math.round(p[1] * 1e5);
    out += enc(lat - pLat) + enc(lon - pLon);
    pLat = lat; pLon = lon;
  }
  return out;
}

// Keep at most `max` points, evenly spaced, always keeping the first and last.
export function thinPoints(p, max = 400) {
  if (!p || p.length <= max) return p || [];
  return Array.from({ length: max }, (_, i) => p[Math.round(i * (p.length - 1) / (max - 1))]);
}
