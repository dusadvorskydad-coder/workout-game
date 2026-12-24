// Body (XP), levely, série a odznaky. Počítají se z aktivity hráče,
// takže jsou vždy v souladu s tím, co je uložené.

import type { Activity, Spot } from '../types';

export const XP = {
  firstVisit: 100,
  checkIn: 50,
  result: 30,
  rating: 10,
  photo: 25,
  /** Za každý uběhnutý kilometr, nejvýš 10 km denně. */
  runKm: 20,
  /** Dokončený okruh mezi hřišti. */
  route: 80,
} as const;

/** Kolik bodů je potřeba celkem na dosažení levelu n (level 1 = 0 bodů). */
export function xpForLevel(n: number): number {
  return (100 * (n - 1) * n) / 2;
}

export function levelOf(xp: number) {
  let level = 1;
  while (xpForLevel(level + 1) <= xp) level++;
  const from = xpForLevel(level);
  const to = xpForLevel(level + 1);
  return { level, from, to, progress: (xp - from) / (to - from) };
}

const LEVEL_TITLES = [
  'Nováček', 'Rozcvička', 'Pravidelný', 'Bojovník', 'Atlet',
  'Bestie', 'Mistr hrazdy', 'Legenda', 'Titán',
];

export function levelTitle(level: number): string {
  return LEVEL_TITLES[Math.min(LEVEL_TITLES.length - 1, Math.floor((level - 1) / 2))];
}

export type XpEvent = { at: string; xp: number; label: string };

/** Rozpis všech bodů. Omezení brání sbírání bodů opakovaným ukládáním. */
export function xpEvents(activity: Activity): XpEvent[] {
  const events: XpEvent[] = [];
  const visited = new Set<string>();
  const checkins = [...activity.checkins].sort((a, b) => a.at.localeCompare(b.at));
  for (const c of checkins) {
    if (!visited.has(c.spotId)) {
      visited.add(c.spotId);
      events.push({ at: c.at, xp: XP.firstVisit, label: 'Nové hřiště' });
    }
    events.push({ at: c.at, xp: XP.checkIn, label: 'Check-in' });
  }
  // Ověřené výsledky: nejvýš 3 za den na jednom hřišti.
  const perDay = new Map<string, number>();
  for (const r of [...activity.results].sort((a, b) => a.at.localeCompare(b.at))) {
    if (!r.verified) continue;
    const key = `${r.spotId}/${r.at.slice(0, 10)}`;
    const n = perDay.get(key) ?? 0;
    if (n >= 3) continue;
    perDay.set(key, n + 1);
    events.push({ at: r.at, xp: XP.result, label: 'Výsledek na hřišti' });
  }
  for (const _ of activity.ratings) events.push({ at: '', xp: XP.rating, label: 'Hodnocení hřiště' });
  // Fotky: nejvýš 3 za den.
  const photoDay = new Map<string, number>();
  for (const p of activity.photos) {
    const day = p.at.slice(0, 10);
    const n = photoDay.get(day) ?? 0;
    if (n >= 3) continue;
    photoDay.set(day, n + 1);
    events.push({ at: p.at, xp: XP.photo, label: 'Fotka hřiště' });
  }
  // Běh: body za kilometry (max. 10 km za den) a za dokončený okruh.
  const runDay = new Map<string, number>();
  for (const r of activity.runs) {
    const day = r.at.slice(0, 10);
    const used = runDay.get(day) ?? 0;
    const km = Math.min(10 - used, Math.floor(r.distanceM / 1000));
    if (km > 0) {
      runDay.set(day, used + km);
      events.push({ at: r.at, xp: km * XP.runKm, label: `Běh ${km} km` });
    }
    if (r.routeId) events.push({ at: r.at, xp: XP.route, label: 'Okruh mezi hřišti' });
  }
  return events;
}

export function totalXp(activity: Activity): number {
  return xpEvents(activity).reduce((s, e) => s + e.xp, 0);
}

/** Datum ve tvaru RRRR-MM-DD podle českého času. */
export function pragueDay(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Prague' }).format(date);
}

function prevDay(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** Série: kolik dní po sobě (končících dnes nebo včera) byl hráč na hřišti. */
export function streak(activity: Activity, today = pragueDay()): { current: number; best: number } {
  const days = new Set(activity.checkins.map((c) => c.day));
  let current = 0;
  let day = days.has(today) ? today : prevDay(today);
  while (days.has(day)) {
    current++;
    day = prevDay(day);
  }
  let best = 0;
  for (const d of days) {
    if (days.has(prevDay(d))) continue;
    let len = 0;
    let x = d;
    while (days.has(x)) {
      len++;
      const next = new Date(`${x}T12:00:00Z`);
      next.setUTCDate(next.getUTCDate() + 1);
      x = next.toISOString().slice(0, 10);
    }
    best = Math.max(best, len);
  }
  return { current, best };
}

export type Badge = {
  id: string;
  name: string;
  description: string;
  icon: string;
  earned: boolean;
  /** Pokrok k odznaku, 0–1. */
  progress: number;
};

function pragueHour(iso: string): number {
  return Number(
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Prague', hour: '2-digit', hour12: false }).format(new Date(iso)),
  );
}

export function badges(activity: Activity, spotsById: Map<string, Spot>): Badge[] {
  const spots = new Set(activity.checkins.map((c) => c.spotId));
  const cities = new Set([...spots].map((id) => spotsById.get(id)?.city).filter(Boolean));
  const hours = activity.checkins.map((c) => pragueHour(c.at));
  const { best } = streak(activity);
  const reps = activity.results.filter((r) => r.verified && r.challengeId.startsWith('max-'));
  const hundred = activity.results.some((r) => r.challengeId === 'stovka' && r.verified);
  const make = (id: string, name: string, description: string, icon: string, value: number, goal: number): Badge => ({
    id,
    name,
    description,
    icon,
    earned: value >= goal,
    progress: Math.min(1, value / goal),
  });
  return [
    make('first', 'První krok', 'Udělej první check-in na hřišti.', 'flag-checkered', spots.size, 1),
    make('explorer', 'Průzkumník', 'Navštiv 5 různých hřišť.', 'compass-outline', spots.size, 5),
    make('traveller', 'Cestovatel', 'Cvič ve 3 různých městech.', 'map-marker-path', cities.size, 3),
    make('early', 'Ranní ptáče', 'Check-in před 7. hodinou ráno.', 'weather-sunset-up', hours.some((h) => h < 7) ? 1 : 0, 1),
    make('night', 'Noční sova', 'Check-in po 21. hodině.', 'weather-night', hours.some((h) => h >= 21) ? 1 : 0, 1),
    make('streak3', 'Rozjezd', 'Cvič 3 dny po sobě.', 'fire', best, 3),
    make('streak7', 'Týden v kuse', 'Cvič 7 dní po sobě.', 'fire-circle', best, 7),
    make('streak30', 'Neúnavný', 'Cvič 30 dní po sobě.', 'meteor', best, 30),
    make('photographer', 'Fotograf', 'Přidej 5 fotek hřišť.', 'camera-outline', activity.photos.length, 5),
    make('critic', 'Hodnotitel', 'Ohodnoť 5 hřišť.', 'star-outline', activity.ratings.length, 5),
    make('challenger', 'Vyzyvatel', 'Zapiš 10 ověřených výsledků.', 'trophy-outline', reps.length, 10),
    make('hundred', 'Stovkař', 'Dokonči Stovku na čas na hřišti.', 'numeric-10-box-multiple-outline', hundred ? 1 : 0, 1),
    make('runner', 'Běžec', 'Uběhni celkem 10 km.', 'run-fast', Math.floor(activity.runs.reduce((s, r) => s + r.distanceM, 0) / 1000), 10),
    make('route', 'Okruhář', 'Dokonči 3 okruhy mezi hřišti.', 'map-marker-path', activity.runs.filter((r) => r.routeId).length, 3),
    make('champion', 'Rekordman', 'Vyhraj měsíční žebříček na některém hřišti.', 'crown-outline', activity.seasonWins, 1),
  ];
}
