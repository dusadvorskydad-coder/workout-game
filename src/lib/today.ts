// Přehled dne a týdne na jeden pohled: body, vzdálenost, dny s pohybem a procvičené partie.
import { CHALLENGES } from '../data/challenges';
import { EXERCISES } from '../data/exercises';
import type { Activity } from '../types';
import { pragueDay, xpEvents } from './game';
import { homeMuscles, homeXpByDay, type HomeState } from './home';
import type { QuestState } from './quests';
import type { WalkRecord } from './walk';

export const MUSCLE_GROUPS = [
  { id: 'zada', label: 'Záda', words: ['záda'], exerciseId: 'pullup' },
  { id: 'hrudnik', label: 'Hrudník', words: ['hrudník'], exerciseId: 'pushup' },
  { id: 'paze', label: 'Paže', words: ['bicepsy', 'tricepsy', 'předloktí'], exerciseId: 'dip' },
  { id: 'ramena', label: 'Ramena', words: ['ramena'], exerciseId: 'monkey' },
  { id: 'stred', label: 'Střed těla', words: ['břicho', 'střed těla'], exerciseId: 'plank' },
  { id: 'nohy', label: 'Nohy', words: ['stehna', 'hýždě'], exerciseId: 'squat' },
] as const;

const DAY_LETTERS = ['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne'];

/** Dny aktuálního týdne (pondělí–neděle) ve tvaru RRRR-MM-DD. */
export function weekDays(today = pragueDay()): { day: string; label: string }[] {
  const d = new Date(`${today}T12:00:00Z`);
  const monday = d.getTime() - ((d.getUTCDay() + 6) % 7) * 86400000;
  return DAY_LETTERS.map((label, i) => ({ label, day: new Date(monday + i * 86400000).toISOString().slice(0, 10) }));
}

export function todaySummary(activity: Activity, walks: WalkRecord[], quests: QuestState | null, home: HomeState, today = pragueDay()) {
  const dayOf = (iso: string) => (iso ? pragueDay(new Date(iso)) : '');
  const week = weekDays(today);
  const active = new Set([
    ...activity.checkins.map((c) => c.day),
    ...activity.results.map((r) => dayOf(r.at)),
    ...activity.runs.map((r) => dayOf(r.at)),
    ...walks.map((w) => w.day),
    ...home.logs.map((l) => l.day),
    ...(quests?.history ?? []).map((h) => h.day),
  ]);

  const xp =
    (homeXpByDay(home.logs).get(today) ?? 0) +
    xpEvents(activity).filter((e) => dayOf(e.at) === today).reduce((s, e) => s + e.xp, 0) +
    walks.filter((w) => w.day === today).reduce((s, w) => s + w.xp, 0) +
    (quests?.history ?? []).filter((h) => h.day === today).reduce((s, h) => s + h.xp, 0);

  const distanceM =
    activity.runs.filter((r) => dayOf(r.at) === today).reduce((s, r) => s + r.distanceM, 0) +
    walks.filter((w) => w.day === today).reduce((s, w) => s + (w.distanceM ?? 0), 0);

  // Partie: ze zapsaných výsledků tento týden a z dnešních domácích úkolů.
  const inWeek = new Set(week.map((w) => w.day));
  const done: string[] = [];
  for (const r of activity.results) {
    if (inWeek.has(dayOf(r.at))) done.push(...(CHALLENGES.find((c) => c.id === r.challengeId)?.exercises ?? []));
  }
  return {
    xp,
    distanceM,
    homeSets: home.logs.filter((l) => l.day === today).reduce((s, l) => s + l.sets.length, 0),
    results: activity.results.filter((r) => dayOf(r.at) === today).length,
    week: week.map((w) => ({ ...w, active: active.has(w.day), today: w.day === today, future: w.day > today })),
    muscles: muscleCounts(done, homeMuscles(home, inWeek)),
  };
}

export function muscleCounts(exerciseIds: string[], groups: string[] = []) {
  return MUSCLE_GROUPS.map((g) => ({
    ...g,
    count: exerciseIds.filter((id) => {
      const m = EXERCISES[id]?.muscles ?? '';
      return m.includes('celé tělo') || g.words.some((w) => m.includes(w));
    }).length + groups.filter((x) => x === g.id).length,
  }));
}
