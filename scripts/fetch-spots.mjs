// Stáhne z OpenStreetMap všechna workoutová hřiště v ČR, vybavení v jejich okolí
// (voda, lavičky, přístřešky, záchody) a názvy obcí. Prvky blízko sebe spojí
// do hřišť a výsledek uloží do src/data/spots.json.
//
// Použití:  node scripts/fetch-spots.mjs
//   CACHE_DIR=složka  ukládá a znovu používá stažené odpovědi (rychlejší opakování)

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const MIRRORS = [
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass-api.de/api/interpreter',
];
// Prvky blíž než tolik metrů od sebe tvoří jedno hřiště.
const CLUSTER_M = 170;
// Okruh kolem hřiště, ve kterém se hledá voda, lavičky apod.
const AMENITY_M = 150;
// Hranice ČR (s rezervou); dotazy se dělí na dlaždice, aby server nehlásil přetížení.
const BBOX = { s: 48.5, w: 12.0, n: 51.1, e: 18.9 };
const TILE_LAT = 0.65;
const TILE_LON = 1.15;

const cacheDir = process.env.CACHE_DIR;
if (cacheDir) mkdirSync(cacheDir, { recursive: true });

async function overpass(name, query, rounds = 3) {
  const cached = cacheDir && join(cacheDir, `${name}.json`);
  if (cached && existsSync(cached)) return JSON.parse(readFileSync(cached, 'utf8'));
  let lastError;
  for (let attempt = 0; attempt < rounds; attempt++) {
    for (const url of MIRRORS) {
      try {
        const res = await fetch(url, {
          method: 'POST',
          signal: AbortSignal.timeout(240000),
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'User-Agent': 'workout-game/0.2',
          },
          body: 'data=' + encodeURIComponent(query),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (cached) writeFileSync(cached, JSON.stringify(data));
        return data;
      } catch (e) {
        lastError = e;
        console.warn(`  ${name}: ${new URL(url).host} selhal (${e.message ?? e})`);
      }
    }
    if (attempt < rounds - 1) await new Promise((r) => setTimeout(r, 15000));
  }
  throw lastError;
}

function distanceM(a, b) {
  const R = 6371000;
  const rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Jednoduchá mřížka pro rychlé hledání blízkých bodů.
class Grid {
  constructor(cellDeg) {
    this.cell = cellDeg;
    this.map = new Map();
  }
  key(lat, lon) {
    return `${Math.floor(lat / this.cell)}:${Math.floor(lon / this.cell)}`;
  }
  add(item) {
    const k = this.key(item.lat, item.lon);
    if (!this.map.has(k)) this.map.set(k, []);
    this.map.get(k).push(item);
  }
  near(p, rings = 1) {
    const out = [];
    const la = Math.floor(p.lat / this.cell);
    const lo = Math.floor(p.lon / this.cell);
    for (let i = -rings; i <= rings; i++)
      for (let j = -rings; j <= rings; j++) out.push(...(this.map.get(`${la + i}:${lo + j}`) ?? []));
    return out;
  }
}

const pointOf = (el) => el.center ?? el;
const CZ = 'area["ISO3166-1"="CZ"][admin_level=2]->.cz;';

// 1) Cvičební prvky
console.log('Stahuji cvičební prvky…');
const stationData = await overpass(
  'stations',
  `[out:json][timeout:180];${CZ}(nwr["leisure"="fitness_station"](area.cz);nwr["sport"~"calisthenics|street_workout"](area.cz););out center tags;`,
);
const stations = [];
for (const el of stationData.elements) {
  const p = pointOf(el);
  const tags = el.tags ?? {};
  if (p.lat == null) continue;
  // Velká sportoviště (např. celé areály) nejsou cvičební prvky.
  if (tags.leisure && !['fitness_station', 'pitch', 'playground', 'outdoor_seating'].includes(tags.leisure)) continue;
  stations.push({
    osm: `${el.type}/${el.id}`,
    lat: p.lat,
    lon: p.lon,
    name: tags.name ?? null,
    equipment:
      tags.fitness_station && tags.fitness_station !== 'yes'
        ? tags.fitness_station.split(';').map((s) => s.trim())
        : [],
    lit: tags.lit === 'yes' ? true : tags.lit === 'no' ? false : null,
    surface: tags.surface ?? null,
  });
}
console.log(`  ${stations.length} prvků`);

// 2) Názvy obcí: seznam obcí ČR se souřadnicemi (github.com/33bcdd/souradnice-mest).
//    Overpass na dotazy na obce v celé republice často nestíhá.
console.log('Stahuji seznam obcí…');
const csvUrl = 'https://raw.githubusercontent.com/33bcdd/souradnice-mest/master/souradnice.csv';
const csv = cacheDir && existsSync(join(cacheDir, 'obce.csv'))
  ? readFileSync(join(cacheDir, 'obce.csv'), 'utf8')
  : await (await fetch(csvUrl, { signal: AbortSignal.timeout(60000) })).text();
if (cacheDir) writeFileSync(join(cacheDir, 'obce.csv'), csv);
const placeGrid = new Grid(0.1); // městské části (zatím prázdné)
const cityGrid = new Grid(0.1);
const byName = new Map();
for (const line of csv.trim().split('\n').slice(1)) {
  const cols = line.split(',');
  const lat = Number(cols[7]);
  const lon = Number(cols[8]);
  if (!cols[0] || Number.isNaN(lat)) continue;
  const item = { name: cols[0], lat, lon };
  cityGrid.add(item);
  if (!byName.has(item.name)) byName.set(item.name, item);
}
console.log(`  ${byName.size} obcí`);
// Velká města (počet obyvatel) – hřiště v jejich okruhu patří k nim.
const BIG = { Praha: 1300000, Brno: 400000, Ostrava: 280000, Plzeň: 185000, Liberec: 105000, Olomouc: 100000,
  'České Budějovice': 95000, 'Hradec Králové': 93000, 'Ústí nad Labem': 92000, Pardubice: 92000, Zlín: 74000,
  Havířov: 70000, Kladno: 69000, Most: 64000, Opava: 56000, 'Frýdek-Místek': 55000, Jihlava: 51000,
  Karviná: 50000, Teplice: 49000 };
const bigCities = Object.entries(BIG)
  .map(([name, pop]) => ({ ...byName.get(name), name, pop }))
  .filter((c) => c.lat != null);

// 3) Vybavení v okolí, po dlaždicích
console.log('Stahuji vodu, lavičky a další vybavení v okolí…');
const amenities = [];
const tiles = [];
for (let s = BBOX.s; s < BBOX.n; s += TILE_LAT)
  for (let w = BBOX.w; w < BBOX.e; w += TILE_LON)
    tiles.push([s, w, Math.min(s + TILE_LAT, BBOX.n), Math.min(w + TILE_LON, BBOX.e)]);
let done = 0;
for (const [s, w, n, e] of process.env.SKIP_AMENITIES ? [] : tiles) {
  done++;
  const inTile = stations.some((p) => p.lat >= s && p.lat < n && p.lon >= w && p.lon < e);
  if (!inTile) continue;
  const bbox = `${s.toFixed(3)},${w.toFixed(3)},${n.toFixed(3)},${e.toFixed(3)}`;
  let data;
  try {
    data = await overpass(
    `amenities-${bbox}`,
    `[out:json][timeout:180][bbox:${bbox}];(nwr["leisure"="fitness_station"];nwr["sport"~"calisthenics|street_workout"];)->.st;` +
      `(node(around.st:${AMENITY_M})["amenity"~"^(drinking_water|water_point|bench|shelter|toilets)$"];` +
      `node(around.st:${AMENITY_M})["leisure"="picnic_table"];` +
      `way(around.st:${AMENITY_M})["highway"]["lit"="yes"];);out center tags;`,
    1,
  );
  } catch {
    console.warn(`  dlaždice ${done}/${tiles.length}: vybavení se nepodařilo stáhnout, přeskakuji`);
    continue;
  }
  for (const el of data.elements) {
    const p = pointOf(el);
    const t = el.tags ?? {};
    const kind =
      t.highway ? 'lit' : t.amenity === 'water_point' ? 'drinking_water' : t.amenity ?? (t.leisure === 'picnic_table' ? 'bench' : null);
    if (!kind || p.lat == null) continue;
    // Pitná voda označená jako nepitná se nepočítá.
    if (kind === 'drinking_water' && t.drinking_water === 'no') continue;
    amenities.push({ kind, lat: p.lat, lon: p.lon });
  }
  console.log(`  dlaždice ${done}/${tiles.length}: celkem ${amenities.length} prvků vybavení`);
}

// 4) Spojení prvků do hřišť
const stationGrid = new Grid(0.01);
stations.forEach((s, i) => stationGrid.add({ ...s, i }));
const parent = stations.map((_, i) => i);
const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
for (const [i, s] of stations.entries()) {
  for (const o of stationGrid.near(s)) {
    if (o.i > i && distanceM(s, o) <= CLUSTER_M) parent[find(o.i)] = find(i);
  }
}
const groups = new Map();
stations.forEach((s, i) => {
  const r = find(i);
  if (!groups.has(r)) groups.set(r, []);
  groups.get(r).push(s);
});

const amenityGrid = new Grid(0.01);
amenities.forEach((a) => amenityGrid.add(a));

function nearest(grid, p, rings, filter = () => true) {
  let best = null;
  for (const item of grid.near(p, rings)) {
    if (!filter(item)) continue;
    const d = distanceM(p, item);
    if (!best || d < best.d) best = { ...item, d };
  }
  return best;
}

function cityOf(p) {
  // Uvnitř velkého města (podle počtu obyvatel) se hřiště řadí k němu.
  for (const c of bigCities) {
    const radius = c.pop > 1000000 ? 14000 : c.pop > 300000 ? 10000 : c.pop > 90000 ? 7000 : 5000;
    if (distanceM(p, c) <= radius) return c.name;
  }
  return nearest(cityGrid, p, 2)?.name ?? null;
}

const spots = [...groups.values()].map((members) => {
  const lat = members.reduce((s, m) => s + m.lat, 0) / members.length;
  const lon = members.reduce((s, m) => s + m.lon, 0) / members.length;
  const center = { lat, lon };
  const radiusM = Math.round(Math.max(...members.map((m) => distanceM(m, center))));
  const around = amenityGrid
    .near(center)
    .filter((a) => distanceM(a, center) <= AMENITY_M + radiusM);
  const count = (kind) => around.filter((a) => a.kind === kind).length;
  const water = around
    .filter((a) => a.kind === 'drinking_water')
    .map((a) => Math.round(distanceM(a, center)))
    .sort((a, b) => a - b)[0];
  const litStation = members.some((m) => m.lit === true);
  const city = cityOf(center);
  const district = nearest(placeGrid, center, 1)?.name ?? null;
  return {
    id: members.map((m) => m.osm).sort()[0].replace('/', '-'),
    osmName: members.find((m) => m.name)?.name ?? null,
    city,
    district: district && district !== city ? district : null,
    lat: Number(lat.toFixed(6)),
    lon: Number(lon.toFixed(6)),
    radiusM,
    stationCount: members.length,
    equipment: [...new Set(members.flatMap((m) => m.equipment))].sort(),
    amenities: {
      waterM: water ?? null,
      benches: count('bench'),
      shelter: count('shelter') > 0,
      toilets: count('toilets') > 0,
      lit: litStation || count('lit') > 0,
    },
  };
});

// Názvy: vlastní název z OSM, jinak "Workout <část města / obec>", s pořadovým číslem při shodě.
spots.sort((a, b) => (a.city ?? '').localeCompare(b.city ?? '', 'cs') || b.stationCount - a.stationCount);
const used = new Map();
const result = spots.map(({ osmName, ...spot }) => {
  const base = osmName ?? `Workout ${spot.district ?? spot.city ?? 'hřiště'}`;
  const n = (used.get(base) ?? 0) + 1;
  used.set(base, n);
  return { ...spot, name: n === 1 ? base : `${base} ${n}` };
});

const out = resolve(dirname(fileURLToPath(import.meta.url)), '../src/data/spots.json');
writeFileSync(out, JSON.stringify(result) + '\n');
const cities = new Set(result.map((s) => s.city));
console.log(`Uloženo ${result.length} hřišť ve ${cities.size} obcích do ${out}`);
