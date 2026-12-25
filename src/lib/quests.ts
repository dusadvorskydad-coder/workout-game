// Denní questy: každý den 3 úkoly podle zvolené obtížnosti. Mění se o půlnoci (pražský čas).
// Úkoly na hřišti a běh se plní samy podle aktivity, domácí cviky si hráč odklikne.

import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Activity } from '../types';
import { pragueDay } from './game';

export type Difficulty = 'easy' | 'medium' | 'hard';

export const DIFFICULTIES: { id: Difficulty; label: string; description: string; icon: string }[] = [
  { id: 'easy', label: 'Pohodový', description: 'Začínám. Krátké úkoly, hlavně se rozhýbat.', icon: 'sprout' },
  { id: 'medium', label: 'Sportovec', description: 'Cvičím pravidelně a chci se zlepšovat.', icon: 'arm-flex' },
  { id: 'hard', label: 'Bestie', description: 'Chci pořádně zabrat každý den.', icon: 'fire' },
];

type Kind = 'checkin' | 'run' | 'result' | 'home' | 'spots';

export type Quest = {
  id: string;
  kind: Kind;
  title: string;
  icon: string;
  target: number;
  unit: string;
  xp: number;
  /** Počítá se i cesta pěšky na hřiště, nejen zaznamenaný běh. */
  walkCounts?: boolean;
  /** Jen domácí úkoly: co se odklikává. */
  homeExercise?: string;
};

type Template = (d: Difficulty) => Omit<Quest, 'id'>;
const pick = <T,>(d: Difficulty, easy: T, medium: T, hard: T) => (d === 'easy' ? easy : d === 'medium' ? medium : hard);
const XP_BY = { easy: 40, medium: 60, hard: 90 } as const;

const OUTDOOR: Template[] = [
  (d) => ({ kind: 'checkin', title: 'Dojdi na workoutové hřiště', icon: 'map-marker-check', target: 1, unit: 'hřiště', xp: XP_BY[d] }),
  (d) => ({ kind: 'spots', title: `Navštiv ${pick(d, 1, 2, 3)} různá hřiště`, icon: 'map-marker-multiple', target: pick(d, 1, 2, 3), unit: 'hřiště', xp: XP_BY[d] + 20 }),
  (d) => ({ kind: 'result', title: 'Zapiš výsledek ve výzvě na hřišti', icon: 'trophy', target: pick(d, 1, 2, 3), unit: 'výsledky', xp: XP_BY[d] }),
];
const RUN: Template[] = [
  (d) => ({ kind: 'run', title: `Uběhni ${pick(d, 1, 3, 6)} km`, icon: 'run-fast', target: pick(d, 1000, 3000, 6000), unit: 'm', xp: XP_BY[d] + 10 }),
  (d) => ({ kind: 'run', title: `Doběhni nebo dojdi ${pick(d, 2, 4, 8)} km`, icon: 'walk', target: pick(d, 2000, 4000, 8000), unit: 'm', xp: XP_BY[d], walkCounts: true }),
];
const HOME: Template[] = [
  (d) => ({ kind: 'home', title: `${pick(d, 20, 50, 100)} kliků doma`, icon: 'home', target: pick(d, 20, 50, 100), unit: 'kliků', xp: XP_BY[d], homeExercise: 'pushup' }),
  (d) => ({ kind: 'home', title: `${pick(d, 30, 60, 120)} dřepů`, icon: 'human', target: pick(d, 30, 60, 120), unit: 'dřepů', xp: XP_BY[d], homeExercise: 'squat' }),
  (d) => ({ kind: 'home', title: `Plank celkem ${pick(d, 1, 3, 5)} min`, icon: 'timer-outline', target: pick(d, 60, 180, 300), unit: 's', xp: XP_BY[d], homeExercise: 'plank' }),
  (d) => ({ kind: 'home', title: `${pick(d, 10, 25, 50)} angličáků`, icon: 'lightning-bolt', target: pick(d, 10, 25, 50), unit: 'angličáků', xp: XP_BY[d] + 10, homeExercise: 'burpee' }),
];

/** Jednoduchý deterministický generátor, ať má hráč celý den stejné úkoly. */
function seeded(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

export function dailyQuests(userId: string, difficulty: Difficulty, day = pragueDay()): Quest[] {
  const rnd = seeded(`${userId}|${day}|${difficulty}`);
  const from = (list: Template[]) => list[Math.floor(rnd() * list.length)](difficulty);
  // Každý den jeden úkol venku na hřišti, jeden běh a jeden doma.
  return [from(OUTDOOR), from(RUN), from(HOME)].map((q, i) => ({ ...q, id: `${day}-${i}` }));
}

/** Postup v úkolu z dnešní aktivity (domácí úkoly z odkliknutých opakování). */
export function questProgress(q: Quest, activity: Activity, home: Record<string, number>, day = pragueDay()): number {
  const today = (iso: string) => pragueDay(new Date(iso)) === day;
  switch (q.kind) {
    case 'checkin':
      return activity.checkins.filter((c) => c.day === day).length;
    case 'spots':
      return new Set(activity.checkins.filter((c) => c.day === day).map((c) => c.spotId)).size;
    case 'result':
      return activity.results.filter((r) => r.verified && today(r.at)).length;
    case 'run':
      return activity.runs.filter((r) => today(r.at)).reduce((s, r) => s + r.distanceM, 0);
    case 'home':
      return home[q.id] ?? 0;
  }
}

// ---------- Uložené nastavení a odkliknuté domácí úkoly ----------

const KEY = 'workout-game/v2/quests';
type Stored = { difficulty: Difficulty | null; day: string; home: Record<string, number>; claimed: string[]; history: { day: string; xp: number }[] };
const EMPTY: Stored = { difficulty: null, day: '', home: {}, claimed: [], history: [] };

export async function loadQuestState(): Promise<Stored> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const s: Stored = raw ? { ...EMPTY, ...JSON.parse(raw) } : EMPTY;
    const day = pragueDay();
    return s.day === day ? s : { ...s, day, home: {}, claimed: [] };
  } catch {
    return EMPTY;
  }
}

export async function saveQuestState(s: Stored): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(s));
}

export type QuestState = Stored;

/** Body ze splněných questů (všechny dny). */
export function questXp(s: Stored): number {
  return s.history.reduce((sum, h) => sum + h.xp, 0);
}
