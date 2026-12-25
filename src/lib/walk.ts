// Cesta na hřiště přímo ve hře: pěší trasa, zbývající vzdálenost a body za cestu.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { distanceM } from './geo';
import { pragueDay } from './game';

type LL = { lat: number; lon: number };
export type WalkRoute = { path: [number, number][]; distanceM: number; durationS: number; real: boolean };

/** Pěší trasa z otevřeného routeru FOSSGIS (data OpenStreetMap). Bez sítě: přímá čára. */
export async function fetchWalkRoute(from: LL, to: LL): Promise<WalkRoute> {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 8000);
    const url = `https://routing.openstreetmap.de/routed-foot/route/v1/foot/${from.lon},${from.lat};${to.lon},${to.lat}?overview=full&geometries=geojson`;
    const r = await fetch(url, { signal: ctrl.signal });
    clearTimeout(t);
    const j = await r.json();
    const route = j.routes?.[0];
    if (route?.geometry?.coordinates?.length) {
      const path = route.geometry.coordinates as [number, number][];
      path.push([to.lon, to.lat]);
      return { path, distanceM: route.distance, durationS: Math.max(route.duration, route.distance / 1.4), real: true };
    }
  } catch {}
  const d = distanceM(from, to);
  return { path: [[from.lon, from.lat], [to.lon, to.lat]], distanceM: d * 1.25, durationS: (d * 1.25) / 1.3, real: false };
}

/** Kolik zbývá po trase a jak daleko jsem od ní. */
export function progressOnPath(path: [number, number][], p: LL): { remainingM: number; offRouteM: number; index: number } {
  const kx = 111320 * Math.cos((p.lat * Math.PI) / 180);
  const ky = 110540;
  let best = { i: 0, t: 0, d: Infinity };
  for (let i = 1; i < path.length; i++) {
    const ax = (path[i - 1][0] - p.lon) * kx, ay = (path[i - 1][1] - p.lat) * ky;
    const bx = (path[i][0] - p.lon) * kx, by = (path[i][1] - p.lat) * ky;
    const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
    const t = l ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l)) : 0;
    const d = Math.hypot(ax + t * dx, ay + t * dy);
    if (d < best.d) best = { i, t, d };
  }
  const at = (k: number) => ({ lon: path[k][0], lat: path[k][1] });
  let rem = (1 - best.t) * distanceM(at(best.i - 1), at(best.i));
  for (let k = best.i; k < path.length - 1; k++) rem += distanceM(at(k), at(k + 1));
  return { remainingM: rem + best.d, offRouteM: best.d, index: best.i };
}

// ---------- Body ----------
export const WALK_XP = { per100m: 2, maxDistanceXp: 40, arrive: 20, speedBonus: 30 };
export type WalkRecord = { spotId: string; day: string; xp: number; distanceM?: number };
const KEY = 'workout-game/v2/walks';

export async function loadWalks(): Promise<WalkRecord[]> {
  try {
    return JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]');
  } catch {
    return [];
  }
}
export async function saveWalks(all: WalkRecord[]) {
  await AsyncStorage.setItem(KEY, JSON.stringify(all.slice(-500)));
}
export const walkedToday = (all: WalkRecord[], spotId: string) => all.some((w) => w.spotId === spotId && w.day === pragueDay());
export const distanceXp = (walkedM: number) => Math.min(WALK_XP.maxDistanceXp, Math.floor((Math.max(0, walkedM) / 100) * WALK_XP.per100m));
