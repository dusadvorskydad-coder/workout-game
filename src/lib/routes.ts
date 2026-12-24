// Okruhy: běh mezi hřišti, která jsou blízko sebe. Na každém hřišti krátké cvičení.

import type { Spot } from '../types';
import { distanceM } from './geo';

export type RouteStop = { spot: Spot; task: string };
export type SpotRoute = { id: string; stops: RouteStop[]; lengthM: number };

const MAX_LEG = 1600;
const MIN_LEG = 250;
const TASKS = ['10 kliků', '15 dřepů', '5 shybů nebo 10 australských shybů', '20 s plank', '10 dipů nebo 10 kliků', '10 výpadů'];

/** Seskládá okruh: z hřiště vždy k nejbližšímu dalšímu, max. 4 zastávky. */
function chain(start: Spot, candidates: Spot[]): Spot[] {
  const path = [start];
  while (path.length < 4) {
    const last = path[path.length - 1];
    const next = candidates
      .filter((s) => !path.includes(s))
      .map((s) => ({ s, d: distanceM(last, s) }))
      .filter((x) => x.d >= MIN_LEG && x.d <= MAX_LEG)
      .sort((a, b) => a.d - b.d)[0];
    if (!next) break;
    path.push(next.s);
  }
  return path;
}

export function routeId(spots: Spot[]): string {
  return 'route-' + spots.map((s) => s.id).join('~');
}

export function buildRoute(spots: Spot[]): SpotRoute {
  let lengthM = 0;
  for (let i = 1; i < spots.length; i++) lengthM += distanceM(spots[i - 1], spots[i]);
  return {
    id: routeId(spots),
    stops: spots.map((spot, i) => ({ spot, task: TASKS[i % TASKS.length] })),
    lengthM,
  };
}

/** Okruhy začínající poblíž dané polohy, seřazené podle vzdálenosti začátku. */
export function nearbyRoutes(all: Spot[], from: { lat: number; lon: number }, radiusM = 4000, limit = 6): SpotRoute[] {
  const near = all.filter((s) => distanceM(from, s) <= radiusM + MAX_LEG * 3);
  const starts = near.filter((s) => distanceM(from, s) <= radiusM).sort((a, b) => distanceM(from, a) - distanceM(from, b));
  const seen = new Set<string>();
  const routes: SpotRoute[] = [];
  for (const start of starts) {
    const path = chain(start, near);
    if (path.length < 2) continue;
    const key = path.map((s) => s.id).sort().join('|');
    if (seen.has(key)) continue;
    seen.add(key);
    routes.push(buildRoute(path));
    if (routes.length >= limit) break;
  }
  return routes;
}

export function routeFromId(id: string, byId: Map<string, Spot>): SpotRoute | null {
  if (!id.startsWith('route-')) return null;
  const spots = id.slice(6).split('~').map((x) => byId.get(x));
  if (spots.some((s) => !s) || spots.length < 2) return null;
  return buildRoute(spots as Spot[]);
}
