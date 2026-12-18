// Keep location data separate from the distance calculation.
const hospitals = require('./hospitals.json');
const policeStations = require('./police-stations.json');
if (!Array.isArray(hospitals) || !Array.isArray(policeStations) ||
    hospitals.some(item => !item || item.type !== 'hospital') ||
    policeStations.some(item => !item || item.type !== 'police')) {
  throw new Error('Hospital and police files must be lists containing their respective types.');
}
const responders = [...hospitals, ...policeStations];

function validateResponders(items) {
  if (!Array.isArray(items)) throw new Error('Responder locations must be a list.');
  const seen = new Set();
  for (const item of items) {
    if (!item || typeof item.name !== 'string' || !item.name.trim() ||
        !['hospital', 'police'].includes(item.type) ||
        !Number.isFinite(item.lat) || Math.abs(item.lat) > 90 ||
        !Number.isFinite(item.lng) || Math.abs(item.lng) > 180) {
      throw new Error('Invalid responder: each entry needs a name, type, and valid numeric coordinates.');
    }
    const key = item.type + ':' + item.name.trim().toLowerCase();
    if (seen.has(key)) throw new Error('Duplicate responder name and type: ' + item.name);
    seen.add(key);
  }
}
validateResponders(responders);

function distanceKm(lat1, lng1, lat2, lng2) {
  const r = Math.PI / 180;
  const a = Math.sin((lat2 - lat1) * r / 2) ** 2 +
    Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin((lng2 - lng1) * r / 2) ** 2;
  return 12742.0176 * Math.asin(Math.sqrt(Math.min(1, a)));
}
function nearestByType(lat, lng, responders, type) {
  return responders.filter(r => r.type === type && Number.isFinite(r.lat) && Number.isFinite(r.lng))
    .map(responder => ({ responder, distanceKm: distanceKm(lat, lng, responder.lat, responder.lng) }))
    .sort((a, b) => a.distanceKm - b.distanceKm)[0] || null;
}
module.exports = { responders, validateResponders, distanceKm, nearestByType };
