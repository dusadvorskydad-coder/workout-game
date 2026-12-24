// Použití: npm i --no-save @mapbox/vector-tile pbf@3 && node scripts/name-spots.mjs src/data/spots.json src/data/spots.json
// Popisné názvy hřišť z dlaždic OpenFreeMap (data © OpenStreetMap).
import { VectorTile } from '@mapbox/vector-tile';
import Pbf from 'pbf';
import fs from 'node:fs';
const SRC = process.argv[2];
const spots = JSON.parse(fs.readFileSync(SRC, 'utf8'));
const Z = 14, BASE = 'https://tiles.openfreemap.org/planet/20261220_080001_pt';
const tileOf = (lat, lon) => [Math.floor(((lon + 180) / 360) * 2 ** Z), Math.floor(((1 - Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) / 2) * 2 ** Z)];
const cache = new Map();
async function tile(x, y) {
  const k = `${x}_${y}`;
  if (cache.has(k)) return cache.get(k);
  fs.mkdirSync('/tmp/wg-tiles', { recursive: true }); const f = `/tmp/wg-tiles/${k}.pbf`;
  let buf;
  if (fs.existsSync(f)) buf = fs.readFileSync(f);
  else {
    for (let i = 0; i < 4; i++) {
      try { const r = await fetch(`${BASE}/${Z}/${x}/${y}.pbf`); if (r.ok) { buf = Buffer.from(await r.arrayBuffer()); break; } } catch {}
      await new Promise((s) => setTimeout(s, 1000 * (i + 1)));
    }
    if (!buf) return null;
    fs.writeFileSync(f, buf);
  }
  const t = new VectorTile(new Pbf(buf));
  const feats = [];
  for (const [layer, l] of Object.entries(t.layers)) {
    if (!['transportation_name', 'poi', 'park', 'waterway', 'water_name', 'place', 'landcover', 'landuse', 'water'].includes(layer)) continue;
    for (let i = 0; i < l.length; i++) {
      const fe = l.feature(i);
      const p = fe.properties;
      if (!p.name && !['landcover', 'landuse', 'water'].includes(layer)) continue;
      feats.push({ layer, cls: p.class, sub: p.subclass, name: p['name:cs'] || p.name, geo: fe.toGeoJSON(x, y, Z).geometry });
    }
  }
  cache.set(k, feats);
  return feats;
}
// Vzdálenost bodu od geometrie (m); polygon obsahující bod = 0.
function dist(p, g) {
  const kx = 111320 * Math.cos((p.lat * Math.PI) / 180), ky = 110540;
  const P = (c) => [(c[0] - p.lon) * kx, (c[1] - p.lat) * ky];
  const seg = (a, b) => { const A = P(a), B = P(b); const dx = B[0] - A[0], dy = B[1] - A[1]; const l = dx * dx + dy * dy; let t = l ? -(A[0] * dx + A[1] * dy) / l : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(A[0] + t * dx, A[1] + t * dy); };
  const line = (cs) => { let m = Infinity; if (cs.length === 1) return Math.hypot(...P(cs[0])); for (let i = 1; i < cs.length; i++) m = Math.min(m, seg(cs[i - 1], cs[i])); return m; };
  const inside = (ring) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = P(ring[i]), [xj, yj] = P(ring[j]); if (yi > 0 !== yj > 0 && 0 < ((xj - xi) * (0 - yi)) / (yj - yi) + xi) c = !c; } return c; };
  const poly = (rings) => (inside(rings[0]) && !rings.slice(1).some(inside) ? 0 : Math.min(...rings.map(line)));
  switch (g.type) {
    case 'Point': return line([g.coordinates]);
    case 'MultiPoint': return line(g.coordinates.length ? [g.coordinates[0]] : []);
    case 'LineString': return line(g.coordinates);
    case 'MultiLineString': return Math.min(...g.coordinates.map(line));
    case 'Polygon': return poly(g.coordinates);
    case 'MultiPolygon': return Math.min(...g.coordinates.map(poly));
  }
  return Infinity;
}
const STREETS = new Set(['minor', 'tertiary', 'secondary', 'primary', 'trunk', 'service', 'residential', 'living_street', 'pedestrian']);
const generic = (s) => s.name.replace(/^Workout /, '').replace(/ \d+$/, '') === s.city || /^(Venkovní (posilovna|tělocvična|fitness)|Workout|Workoutové hřiště|Street workout|Fitness)( \d+)?$/i.test(s.name);
const shortSchool = (n) => n.replace(/Základní škola/i, 'ZŠ').replace(/Mateřská škola/i, 'MŠ').replace(/Střední odborná škola/i, 'SOŠ').replace(/Střední průmyslová škola/i, 'SPŠ').replace(/,? příspěvková organizace/i, '').split(',')[0].trim();
let done = 0, renamed = 0;
for (const s of spots) {
  const [x, y] = tileOf(s.lat, s.lon);
  const feats = [];
  for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) { const f = await tile(x + dx, y + dy); if (f) feats.push(...f); }
  const near = (pred, max) => { let best = null; for (const f of feats) { if (!pred(f)) continue; const d = dist(s, f.geo); if (d <= max && (!best || d < best.d)) best = { ...f, d }; } return best; };
  const park = near((f) => (f.layer === 'park' || (f.layer === 'poi' && f.cls === 'park')) && f.name, 60);
  const river = near((f) => f.layer === 'waterway' && f.name && ['river', 'canal'].includes(f.cls), 150) || near((f) => f.layer === 'waterway' && f.name && f.cls === 'stream', 60);
  const lake = near((f) => f.layer === 'water_name' && f.name, 150);
  const school = near((f) => f.layer === 'poi' && ['school', 'college'].includes(f.cls) && f.name, 90);
  const sport = near((f) => f.layer === 'poi' && ['stadium', 'sports_centre', 'pitch'].includes(f.sub || f.cls) && f.name && f.name.length < 32, 80);
  const street = near((f) => f.layer === 'transportation_name' && STREETS.has(f.cls) && /^[\p{Lu}0-9]/u.test(f.name), 70) || near((f) => f.layer === 'transportation_name' && /^[\p{Lu}]/u.test(f.name) && f.name.length < 30, 120);
  const hood = near((f) => f.layer === 'place' && ['suburb', 'neighbourhood', 'quarter'].includes(f.cls) && f.name !== s.city, 700);
  const wood = near((f) => f.layer === 'landcover' && f.cls === 'wood', 0);
  const green = near((f) => (f.layer === 'landcover' && f.cls === 'grass') || (f.layer === 'landuse' && ['park', 'recreation_ground', 'cemetery'].includes(f.cls)), 0) || park;
  const housing = near((f) => f.layer === 'landuse' && f.cls === 'residential', 0);
  const water = river || lake || near((f) => f.layer === 'water', 80);

  // Lokalita: krátký popis, jak to tam vypadá.
  const tags = [];
  if (wood) tags.push('v lese');
  else if (park) tags.push(park.name.match(/^(park|sad|sady|zahrada)/i) ? park.name : `park ${park.name}`);
  else if (green) tags.push('v zeleni');
  if (river) tags.push(river.cls === 'stream' ? `u potoka ${river.name}` : `u řeky ${river.name}`);
  else if (lake) tags.push(/rybník/i.test(lake.name) ? lake.name : `u vody (${lake.name})`);
  else if (water) tags.push('u vody');
  if (school) tags.push(`u školy (${shortSchool(school.name)})`);
  else if (sport) tags.push(`u sportoviště ${sport.name}`);
  if (!wood && housing && !park && hood) tags.push(hood.name);
  else if (!wood && housing && !park) tags.push('mezi domy');
  if (street) tags.push(`ul. ${street.name}`);
  s.locality = tags.slice(0, 3).join(' · ') || null;

  if (generic(s)) {
    let n = null;
    if (park) n = park.name;
    else if (river && river.cls !== 'stream' && river.d < 120) n = `u řeky ${river.name}`;
    else if (school && school.d < 60) n = shortSchool(school.name);
    else if (sport) n = sport.name;
    else if (street) n = street.name;
    else if (hood) n = hood.name;
    else if (wood) n = `v lese (${s.city})`;
    if (n) { s.name = `Workout ${n}`.replace(/^Workout (Workout|workout)/, 'Workout'); renamed++; }
  }
  if (++done % 100 === 0) console.error(done, renamed);
}
// Duplicitní názvy ve stejné obci očíslovat.
const byKey = new Map();
for (const s of spots) { const k = s.city + '|' + s.name; byKey.set(k, (byKey.get(k) || 0) + 1); }
const seen = new Map();
for (const s of spots) { const k = s.city + '|' + s.name; if (byKey.get(k) > 1) { const n = (seen.get(k) || 0) + 1; seen.set(k, n); if (n > 1) s.name = `${s.name} ${n}`; } }
fs.writeFileSync(process.argv[3], JSON.stringify(spots));
console.error('hotovo', done, 'přejmenováno', renamed);
