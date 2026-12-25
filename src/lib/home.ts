// Domácí cvičení: tréninky krok za krokem, deník, body a přenos plánů z hráčovy vlastní appky.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { FIGURES } from '../data/figures';
import { HOME_PLANS, type HomeExercise, type HomePlan } from '../data/homePlans';
import { pragueDay } from './game';

export type HomeSet = { c: string; r: number; side: string; kg?: number; reps?: number; sec?: number };
export type HomeLog = { id: string; plan: string; name: string; day: string; start: number; end: number; sets: HomeSet[] };
export type ActiveHome = { id: string; plan: string; i: number; start: number; sets: HomeSet[]; restUntil: number };
export type HomeState = { plans: HomePlan[]; logs: HomeLog[]; active: ActiveHome | null };

const KEY = 'workout-game/v2/home';
export const EMPTY_HOME: HomeState = { plans: [], logs: [], active: null };

export async function loadHome(): Promise<HomeState> {
  try {
    return { ...EMPTY_HOME, ...JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{}') };
  } catch {
    return EMPTY_HOME;
  }
}
export const saveHome = (s: HomeState) => AsyncStorage.setItem(KEY, JSON.stringify(s));

export const allPlans = (s: HomeState) => [...s.plans, ...HOME_PLANS];
export const planById = (s: HomeState, id: string) => allPlans(s).find((p) => p.id === id);

// ---------- Kroky tréninku ----------
export type HomeStep = { ex: HomeExercise; r: number; side: string; rest?: undefined } | { rest: number; text: string; ex?: undefined };

export function buildSteps(plan: HomePlan): HomeStep[] {
  const out: HomeStep[] = [];
  for (const ex of plan.ex) {
    for (let r = 1; r <= ex.sets; r++) {
      if (ex.sides && ex.sideRest) out.push({ ex, r, side: '1. strana' }, { rest: ex.sideRest, text: 'Pauza mezi stranami' }, { ex, r, side: '2. strana' });
      else out.push({ ex, r, side: ex.sides ? 'obě strany' : '' });
      out.push({ rest: ex.rest || 45, text: r < ex.sets ? `Pauza před ${r + 1}. sérií` : 'Pauza před dalším cvikem' });
    }
  }
  while (out.length && out[out.length - 1].rest != null) out.pop();
  return out;
}

export const isTimed = (ex: HomeExercise) => /\d\s*s\b/.test(ex.reps);
export const targetOf = (ex: HomeExercise) => {
  const m = ex.reps.match(/(\d+)(?:\s*–\s*(\d+))?/);
  return { from: m ? +m[1] : 0, to: m ? +(m[2] ?? m[1]) : 0 };
};

/** Co hráč zapsal u téhle série minule. */
export function lastSet(s: HomeState, plan: string, step: { ex: HomeExercise; r: number; side: string }): HomeSet | undefined {
  for (const l of [...s.logs].sort((a, b) => b.start - a.start)) {
    if (l.plan !== plan) continue;
    const sets = l.sets.filter((x) => x.c === step.ex.c);
    if (sets.length) return sets.find((x) => x.r === step.r && x.side === step.side) ?? sets[sets.length - 1];
  }
}

// ---------- Body ----------
/** 20 za trénink a 3 za sérii, nejvýš 80. Boduje se jeden trénink denně. */
export const homeWorkoutXp = (sets: number) => (sets ? Math.min(80, 20 + sets * 3) : 0);
export function homeXpByDay(logs: HomeLog[]): Map<string, number> {
  const best = new Map<string, number>();
  for (const l of logs) best.set(l.day, Math.max(best.get(l.day) ?? 0, homeWorkoutXp(l.sets.length)));
  return best;
}
export const homeXp = (logs: HomeLog[]) => [...homeXpByDay(logs).values()].reduce((a, b) => a + b, 0);

/** Procvičené partie: každý cvik se v tréninku počítá jednou. */
export function homeMuscles(s: HomeState, days: Set<string>): string[] {
  const out: string[] = [];
  for (const l of s.logs) {
    if (!days.has(l.day)) continue;
    const plan = planById(s, l.plan);
    for (const c of new Set(l.sets.map((x) => x.c))) out.push(...(FIGURES[plan?.ex.find((e) => e.c === c)?.fig ?? '']?.muscles ?? []));
  }
  return out;
}

/** Které domácí úkoly dne plní který panáček. */
export const QUEST_FIGURES: Record<string, string[]> = { pushup: ['pushup'], squat: ['bwsquat', 'squat'], plank: ['plank'] };

// ---------- Přenos z vlastní appky ----------
export type HomeImport = { plans: HomePlan[]; logs: HomeLog[] };

const str = (v: unknown, max: number) => (v == null ? '' : String(v).slice(0, max));
const num = (v: unknown, max: number) => {
  const n = Number(v);
  return v !== '' && v != null && Number.isFinite(n) ? Math.max(0, Math.min(max, n)) : undefined;
};
const isYoutube = (v: unknown) => typeof v === 'string' && /^https:\/\/(youtu\.be|(www\.)?youtube\.com)\/[\w\-/?=&]+$/.test(v);

/** Kód je base64url z JSON. Cizí vstup: všechno se ověřuje a zkracuje. */
export function parseImport(code: string): HomeImport | null {
  try {
    const raw = code.trim().replace(/^.*#import=/s, '').replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
    if (!raw || raw.length > 1_500_000) return null;
    const bytes = Uint8Array.from(atob(raw), (ch) => ch.charCodeAt(0));
    const j = JSON.parse(new TextDecoder().decode(bytes));
    if (j?.v !== 1 || !Array.isArray(j.plans)) return null;
    const plans: HomePlan[] = j.plans.slice(0, 12).map((p: any) => ({
      id: `my-${str(p.id, 40)}`,
      name: str(p.name, 60) || 'Trénink',
      sub: str(p.sub, 120),
      own: true,
      ex: (Array.isArray(p.ex) ? p.ex : []).slice(0, 30).map((e: any) => ({
        c: str(e.c, 6),
        name: str(e.cz, 120),
        sets: Math.max(1, Math.min(10, parseInt(str(e.s, 8).split('–').pop() ?? '') || 1)),
        reps: str(e.r, 40),
        fig: Object.hasOwn(FIGURES, str(e.fig, 20)) ? e.fig : undefined,
        sideRest: num(e.rb, 600) ?? 0,
        rest: num(e.ra, 600) ?? 45,
        sides: !!e.sd,
        weight: str(e.w, 60) || undefined,
        startKg: num(e.wk, 500) || undefined,
        note: str(e.no, 300) || undefined,
        why: str(e.f?.[1], 200) || undefined,
        tempo: str(e.t, 40) || undefined,
        intensity: str(e.i, 40) || undefined,
        video: isYoutube(e.v) ? e.v : undefined,
      })),
    }));
    const names = new Map(plans.map((p) => [p.id, p.name]));
    const today = pragueDay();
    const logs: HomeLog[] = (Array.isArray(j.logs) ? j.logs : [])
      .slice(0, 400)
      .filter((l: any) => /^\d{4}-\d\d-\d\d$/.test(l?.date) && l.date <= today && Array.isArray(l.sets) && l.sets.length)
      .map((l: any) => ({
        id: `my-${str(l.id, 40)}`,
        plan: `my-${str(l.plan, 40)}`,
        name: names.get(`my-${str(l.plan, 40)}`) ?? 'Trénink doma',
        day: l.date,
        start: num(l.start, 1e14) ?? 0,
        end: num(l.end, 1e14) ?? num(l.start, 1e14) ?? 0,
        sets: l.sets.slice(0, 200).map((x: any) => ({ c: str(x.c, 6), r: num(x.r, 20) ?? 1, side: str(x.side, 20), kg: num(x.kg, 1000), reps: num(x.reps, 10000), sec: num(x.sec, 36000) })),
      }));
    return plans.length ? { plans, logs } : null;
  } catch {
    return null;
  }
}

/** Nové plány nahradí starší se stejným id, tréninky v deníku se nezdvojí. */
export function mergeImport(s: HomeState, d: HomeImport): HomeState {
  const ids = new Set(d.plans.map((p) => p.id));
  const logs = new Map([...s.logs, ...d.logs].map((l) => [l.id, l]));
  return { ...s, plans: [...d.plans, ...s.plans.filter((p) => !ids.has(p.id))], logs: [...logs.values()] };
}
