// Kalendář pohybu a sezónní výzva: 24 tréninků za 12 týdnů, aspoň 6 z nich venku.
// Vše se počítá ze zapsané aktivity, ukládá se jen začátek výzvy a poslední oznámený milník.
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Activity } from '../types';
import { pragueDay } from './game';
import type { HomeState } from './home';
import type { QuestState } from './quests';
import type { WalkRecord } from './walk';

export type DayKind = { out: boolean; home: boolean; /** Počítá se do výzvy jako trénink. */ training: boolean; trainingOut: boolean };
export type ActiveDays = Map<string, DayKind>;

export const GOAL = 24;
export const GOAL_OUT = 6;
export const LENGTH_DAYS = 84;
/** Nejdelší pauza mezi tréninky; delší se bere z týdnů volna. */
export const MAX_GAP = 5;
export const FREE_WEEKS = 3;
export const MIN_HOME_SETS = 5;
export const MILESTONES = [
  { at: 6, xp: 50 },
  { at: 12, xp: 100 },
  { at: 18, xp: 150 },
  { at: 24, xp: 300 },
];

export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);

/** Dny s pohybem. Trénink = check-in nebo výsledek na hřišti, běh od 1 km, doma aspoň 5 sérií za den. */
export function activeDays(activity: Activity, walks: WalkRecord[], home: HomeState, quests: QuestState | null): ActiveDays {
  const days: ActiveDays = new Map();
  const at = (day: string) => {
    if (!days.has(day)) days.set(day, { out: false, home: false, training: false, trainingOut: false });
    return days.get(day)!;
  };
  const out = (day: string, training: boolean) => {
    const d = at(day);
    d.out = true;
    if (training) d.training = d.trainingOut = true;
  };
  for (const c of activity.checkins) out(c.day, true);
  for (const r of activity.results) {
    const day = pragueDay(new Date(r.at));
    if (r.verified) out(day, true);
    else at(day);
  }
  for (const r of activity.runs) out(pragueDay(new Date(r.at)), r.distanceM >= 1000);
  for (const w of walks) out(w.day, false);
  const sets = new Map<string, number>();
  for (const l of home.logs) sets.set(l.day, (sets.get(l.day) ?? 0) + l.sets.length);
  for (const [day, n] of sets) {
    const d = at(day);
    d.home = true;
    if (n >= MIN_HOME_SETS) d.training = true;
  }
  for (const h of quests?.history ?? []) at(h.day);
  return days;
}

export type Attempt = { start: string; /** Kolik milníků už hra oznámila. */ seen: number };
export type ChallengeState = { attempts: Attempt[] };
const KEY = 'workout-game/v2/challenge';
export async function loadChallenge(): Promise<ChallengeState> {
  try {
    const s = JSON.parse((await AsyncStorage.getItem(KEY)) ?? 'null');
    return Array.isArray(s?.attempts) ? s : { attempts: [] };
  } catch {
    return { attempts: [] };
  }
}
export const saveChallenge = (s: ChallengeState) => AsyncStorage.setItem(KEY, JSON.stringify(s));

export type Challenge = {
  name: string;
  start: string;
  end: string;
  status: 'running' | 'done' | 'failed';
  /** Den, kdy pokus skončil. */
  endedOn: string | null;
  trainings: { day: string; out: boolean }[];
  outCount: number;
  freeLeft: number;
  /** Do kdy je potřeba další trénink, aby se nevzal týden volna. */
  nextBy: string;
  reached: { at: number; xp: number; day: string }[];
};

export function challengeName(day: string): string {
  const m = +day.slice(5, 7);
  const season = m === 12 || m <= 2 ? 'Zimní' : m <= 5 ? 'Jarní' : m <= 8 ? 'Letní' : 'Podzimní';
  return `${season} výzva`;
}

const weeksFor = (gap: number) => Math.max(0, Math.ceil((gap - MAX_GAP) / 7));

export function evaluate(start: string, days: ActiveDays, today = pragueDay()): Challenge {
  const end = addDays(start, LENGTH_DAYS - 1);
  const all = [...days].filter(([d, k]) => k.training && d >= start && d <= end && d <= today).sort(([a], [b]) => a.localeCompare(b));
  const trainings: Challenge['trainings'] = [];
  const reached: Challenge['reached'] = [];
  let used = 0;
  let outCount = 0;
  let prev = addDays(start, -1);
  let status: Challenge['status'] = 'running';
  let endedOn: string | null = null;

  for (const [day, k] of all) {
    const weeks = weeksFor(daysBetween(prev, day) - 1);
    if (used + weeks > FREE_WEEKS) break;
    used += weeks;
    prev = day;
    trainings.push({ day, out: k.trainingOut });
    if (k.trainingOut) outCount++;
    for (const m of MILESTONES.slice(reached.length)) {
      // Poslední milník čeká i na tréninky venku.
      if (trainings.length >= m.at && (m.at < GOAL || outCount >= GOAL_OUT)) reached.push({ ...m, day });
    }
    if (reached.length === MILESTONES.length) {
      status = 'done';
      endedOn = day;
      break;
    }
  }

  const failDay = addDays(prev, MAX_GAP + 7 * (FREE_WEEKS - used) + 1);
  if (status === 'running') {
    const last = failDay <= end ? failDay : addDays(end, 1);
    // Dnešek ještě není u konce, trénink se dá stihnout.
    if (today > last || (today === last && last > end)) {
      status = 'failed';
      endedOn = last;
    }
    // Rozdělaná pauza už ubírá volno.
    else used += weeksFor(Math.max(0, daysBetween(prev, today) - 1));
  }
  let nextBy = addDays(prev, MAX_GAP + 1);
  while (nextBy < today) nextBy = addDays(nextBy, 7);
  if (nextBy > end) nextBy = end;
  return { name: challengeName(start), start, end, status, endedOn, trainings, outCount, freeLeft: Math.max(0, FREE_WEEKS - used), nextBy, reached };
}

/** Další pokus začíná nejdřív den po konci předchozího, aby se trénink nepočítal dvakrát. */
export function nextStart(last: Challenge | null, today = pragueDay()): string {
  return last?.endedOn && last.endedOn >= today ? addDays(last.endedOn, 1) : today;
}

/** Kolik dní po sobě se hráč hýbal (končí dnes nebo včera) a nejdelší taková řada. */
export function movementStreak(days: ActiveDays, today = pragueDay()): { current: number; best: number } {
  let best = 0;
  let run = 0;
  let prev = '';
  for (const d of [...days.keys()].sort()) {
    run = prev && daysBetween(prev, d) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return { current: prev && daysBetween(prev, today) <= 1 ? run : 0, best };
}
