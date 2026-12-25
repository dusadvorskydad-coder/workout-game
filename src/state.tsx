import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import spotsData from './data/spots.json';
import { DEFAULT_AVATAR, connect, loadActivity, loadProfile, loadSpotNames, loadUserSpots, onAuthChange } from './lib/backend';
import { distanceM } from './lib/geo';
import { badges, levelOf, totalXp, type Badge, pragueDay } from './lib/game';
import { useHeading } from './lib/useHeading';
import { fetchWalkRoute, loadWalks, saveWalks, type WalkRecord, type WalkRoute } from './lib/walk';
import { keepStorage } from './lib/backup';
import { activeDays, evaluate, GOAL, loadChallenge, movementStreak, nextStart, saveChallenge, type ChallengeState } from './lib/challenge';
import { EMPTY_HOME, homeWorkoutXp, homeXp, homeXpByDay, isTimed, loadHome, mergeImport, planById, QUEST_FIGURES, saveHome, type ActiveHome, type HomeImport, type HomeState } from './lib/home';
import { onImportLink } from './lib/importLink';
import { dailyQuests, loadQuestState, questProgress, questXp, saveQuestState, type Difficulty, type QuestState } from './lib/quests';
import { useLocation, type LocationState } from './lib/useLocation';
import type { Activity, Profile, Spot } from './types';

export const SPOTS: Spot[] = spotsData as Spot[];
export const SPOTS_BY_ID = new Map(SPOTS.map((s) => [s.id, s]));

/** Přidá hřiště od hráčů do společného seznamu. Vrací true, když přibylo něco nového. */
export function mergeSpots(extra: Spot[]): boolean {
  let added = false;
  for (const s of extra) {
    if (SPOTS_BY_ID.has(s.id)) continue;
    SPOTS.push(s);
    SPOTS_BY_ID.set(s.id, s);
    added = true;
  }
  return added;
}

/** Použije názvy od hráčů. Vrací true, když se něco změnilo. */
export function applySpotNames(names: Record<string, string>): boolean {
  let changed = false;
  for (const [id, n] of Object.entries(names)) {
    const s = SPOTS_BY_ID.get(id);
    if (!s || s.name === n) continue;
    if (!s.originalName) s.originalName = s.name;
    s.name = n;
    changed = true;
  }
  return changed;
}

export type Route =
  | { name: 'spot'; spotId: string }
  | { name: 'challenge'; spotId: string; challengeId: string }
  | { name: 'exercise'; exerciseId: string }
  | { name: 'avatar' }
  | { name: 'account' }
  | { name: 'intake' }
  | { name: 'chat'; clientId?: string }
  | { name: 'clients' }
  | { name: 'client'; clientId: string }
  | { name: 'newChallenge'; spotId: string }
  | { name: 'addSpot' }
  | { name: 'renameSpot'; spotId: string }
  | { name: 'quests' }
  | { name: 'season' }
  | { name: 'homePlan'; planId: string }
  | { name: 'homeWorkout' }
  | { name: 'homeImport'; code?: string };

export type Tab = 'map' | 'spots' | 'run' | 'coach' | 'profile';

export type Toast = { id: number; text: string; xp?: number; icon?: string };

const EMPTY: Activity = { checkins: [], results: [], ratings: [], photos: [], runs: [], seasonWins: 0 };

function useAppState() {
  const location = useLocation();
  const compass = useHeading();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [activity, setActivity] = useState<Activity>(EMPTY);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('map');
  const [stack, setStack] = useState<Route[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);
  const [spotsVersion, setSpotsVersion] = useState(0);
  const addSpots = useCallback((extra: Spot[]) => {
    if (mergeSpots(extra)) setSpotsVersion((v) => v + 1);
  }, []);
  useEffect(() => {
    loadUserSpots()
      .then(addSpots)
      .catch(() => {})
      .then(() => loadSpotNames())
      .then((n) => n && applySpotNames(n) && setSpotsVersion((v) => v + 1))
      .catch(() => {});
  }, [addSpots]);
  const spots = useMemo(() => [...SPOTS], [spotsVersion]);

  const refresh = useCallback(async () => {
    try {
      await connect();
      const [p, a] = await Promise.all([loadProfile(), loadActivity()]);
      setProfile(p);
      setActivity(a);
      setLoadError(null);
    } catch (e: any) {
      setLoadError(e?.message ?? 'Něco se pokazilo.');
    }
  }, []);

  useEffect(() => {
    refresh();
    return onAuthChange(refresh);
  }, [refresh]);

  const toast = useCallback((text: string, opts: { xp?: number; icon?: string } = {}) => {
    const id = ++toastId.current;
    setToasts((t) => [...t, { id, text, ...opts }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  const push = useCallback((route: Route) => setStack((s) => [...s, route]), []);
  const back = useCallback(() => setStack((s) => s.slice(0, -1)), []);
  const goTab = useCallback((t: Tab) => {
    setStack([]);
    setTab(t);
  }, []);
  // Záložka Cvičení: venku na hřišti, nebo doma.
  const [place, setPlace] = useState<'out' | 'home'>('out');
  const goSpots = useCallback(() => {
    setPlace('out');
    goTab('spots');
  }, [goTab]);
  const goHomeTraining = useCallback(() => {
    setPlace('home');
    goTab('spots');
  }, [goTab]);
  // Okruh vybraný k běhu (otevře záložku Běh).
  const [pendingRoute, setPendingRoute] = useState<string | null>(null);
  const goRun = useCallback((routeId: string | null) => {
    setPendingRoute(routeId);
    setStack([]);
    setTab('run');
  }, []);

  // ---------- Cesta na hřiště ve hře ----------
  const [walk, setWalk] = useState<(WalkRoute & { spotId: string; startedAt: number; startM: number; targetS: number }) | null>(null);
  const [walks, setWalks] = useState<WalkRecord[]>([]);
  useEffect(() => {
    loadWalks().then(setWalks);
  }, []);
  const startWalk = useCallback(async (spotId: string, from: { lat: number; lon: number }) => {
    const spot = SPOTS_BY_ID.get(spotId);
    if (!spot) return;
    setStack([]);
    setTab('map');
    const r = await fetchWalkRoute(from, spot);
    setWalk({ ...r, spotId, startedAt: Date.now(), startM: r.distanceM, targetS: Math.max(120, Math.round(r.durationS * 1.25)) });
  }, []);
  const rerouteWalk = useCallback(async (from: { lat: number; lon: number }) => {
    setWalk((w) => {
      if (!w) return w;
      const spot = SPOTS_BY_ID.get(w.spotId);
      if (spot) fetchWalkRoute(from, spot).then((r) => setWalk((cur) => (cur && cur.spotId === w.spotId ? { ...cur, path: r.path, real: r.real } : cur)));
      return w;
    });
  }, []);
  const finishWalk = useCallback((record: WalkRecord | null) => {
    setWalk(null);
    if (record) {
      setWalks((all) => {
        const next = [...all, record];
        saveWalks(next);
        return next;
      });
    }
  }, []);
  const walkXp = useMemo(() => walks.reduce((a, w) => a + w.xp, 0), [walks]);

  // ---------- Denní questy ----------
  const [questState, setQuestState] = useState<QuestState | null>(null);
  useEffect(() => {
    loadQuestState().then(setQuestState);
  }, []);
  const updateQuests = useCallback((change: (s: QuestState) => QuestState) => {
    setQuestState((prev) => {
      if (!prev) return prev;
      const next = change(prev);
      saveQuestState(next).catch(() => {});
      return next;
    });
  }, []);
  const quests = useMemo(() => {
    if (!questState?.difficulty) return [];
    return dailyQuests(profile?.id ?? 'host', questState.difficulty, questState.day).map((q) => {
      const walked = q.walkCounts ? walks.filter((w) => w.day === questState.day).reduce((s, w) => s + (w.distanceM ?? 0), 0) : 0;
      const progress = questProgress(q, activity, questState.home, questState.day) + walked;
      return { ...q, progress, done: progress >= q.target, claimed: questState.claimed.includes(q.id) };
    });
  }, [questState, activity, profile?.id, walks]);
  const setDifficulty = useCallback((d: Difficulty) => updateQuests((s) => ({ ...s, difficulty: d })), [updateQuests]);
  const addHomeReps = useCallback((questId: string, n: number) => updateQuests((s) => ({ ...s, home: { ...s.home, [questId]: Math.max(0, (s.home[questId] ?? 0) + n) } })), [updateQuests]);
  const claimQuest = useCallback(
    (questId: string, xp: number) =>
      updateQuests((s) => (s.claimed.includes(questId) ? s : { ...s, claimed: [...s.claimed, questId], history: [...s.history, { day: s.day, xp }] })),
    [updateQuests],
  );

  // ---------- Domácí cvičení ----------
  const [home, setHome] = useState<HomeState>(EMPTY_HOME);
  const [homeReady, setHomeReady] = useState(false);
  useEffect(() => {
    loadHome().then((h) => {
      setHome(h);
      setHomeReady(true);
    });
  }, []);
  useEffect(() => {
    if (homeReady) saveHome(home).catch(() => {});
  }, [home, homeReady]);
  const startHome = useCallback((plan: string) => {
    const start = Date.now();
    setHome((h) => ({ ...h, active: { id: `h${start}`, plan, i: 0, start, sets: [], restUntil: 0 } }));
  }, []);
  const updateHome = useCallback((patch: Partial<ActiveHome>) => setHome((h) => (h.active ? { ...h, active: { ...h.active, ...patch } } : h)), []);
  const importHome = useCallback((d: HomeImport) => setHome((h) => mergeImport(h, d)), []);
  const finishHome = () => {
    const a = home.active;
    if (!a) return;
    const plan = planById(home, a.plan);
    if (!a.sets.length) return setHome({ ...home, active: null });
    const day = pragueDay(new Date(a.start));
    const gained = Math.max(0, homeWorkoutXp(a.sets.length) - (homeXpByDay(home.logs).get(day) ?? 0));
    setHome({ ...home, active: null, logs: [...home.logs, { id: a.id, plan: a.plan, name: plan?.name ?? 'Trénink doma', day, start: a.start, end: Date.now(), sets: a.sets }] });
    // Stejný cvik se rovnou započítá i do dnešního domácího úkolu.
    for (const q of quests) {
      if (q.kind !== 'home' || q.claimed || !q.homeExercise || day !== questState?.day) continue;
      const n = a.sets.reduce((s, x) => {
        const ex = plan?.ex.find((e) => e.c === x.c);
        return ex?.fig && QUEST_FIGURES[q.homeExercise!]?.includes(ex.fig) ? s + ((isTimed(ex) ? x.sec : x.reps) ?? 0) : s;
      }, 0);
      if (n) addHomeReps(q.id, n);
    }
    toast('Trénink uložený', { xp: gained || undefined, icon: 'check-bold' });
  };
  // Odkaz z hráčovy appky otevře potvrzení přenosu.
  useEffect(() => onImportLink((code) => setStack([{ name: 'homeImport', code }])), []);

  const homePoints = useMemo(() => homeXp(home.logs), [home.logs]);

  // ---------- Kalendář pohybu a sezónní výzva ----------
  const days = useMemo(() => activeDays(activity, walks, home, questState), [activity, walks, home, questState]);
  const [challengeState, setChallengeState] = useState<ChallengeState | null>(null);
  useEffect(() => {
    loadChallenge().then(setChallengeState);
    keepStorage();
  }, []);
  const today = pragueDay();
  const attempts = useMemo(() => (challengeState?.attempts ?? []).map((a) => evaluate(a.start, days, today)), [challengeState, days, today]);
  const challenge = attempts.at(-1) ?? null;
  const updateChallenge = (next: ChallengeState) => {
    setChallengeState(next);
    saveChallenge(next).catch(() => {});
  };
  const startChallenge = () => {
    if (!challengeState || challenge?.status === 'running') return;
    updateChallenge({ attempts: [...challengeState.attempts, { start: nextStart(challenge), seen: 0 }] });
  };
  // Každý milník se oznámí jednou, i když se dopočítá až po načtení.
  useEffect(() => {
    const last = challengeState?.attempts.at(-1);
    if (!last || !challenge || challenge.reached.length <= last.seen) return;
    for (const m of challenge.reached.slice(last.seen)) toast(m.at === GOAL ? 'Výzva dokončena, máš čepici' : `Milník ${m.at} tréninků`, { xp: m.xp, icon: 'flag-checkered' });
    updateChallenge({ attempts: [...challengeState!.attempts.slice(0, -1), { ...last, seen: challenge.reached.length }] });
  }, [challenge?.reached.length, challengeState]);
  const milestones = useMemo(() => attempts.flatMap((a) => a.reached), [attempts]);
  const challengeXp = milestones.reduce((s, m) => s + m.xp, 0);
  const challengesDone = attempts.filter((a) => a.status === 'done').length;

  const xp = useMemo(() => totalXp(activity) + (questState ? questXp(questState) : 0) + walkXp + homePoints + challengeXp, [activity, questState, walkXp, homePoints, challengeXp]);
  const level = useMemo(() => levelOf(xp), [xp]);
  const streaks = useMemo(() => movementStreak(days, today), [days, today]);
  const badgeList: Badge[] = useMemo(
    () => badges(activity, SPOTS_BY_ID, { bestStreak: streaks.best, challenge: challengesDone, homeWorkouts: home.logs.length }),
    [activity, streaks.best, challengesDone, home.logs.length],
  );
  const visitedIds = useMemo(() => new Set(activity.checkins.map((c) => c.spotId)), [activity]);

  // Hřiště seřazená podle vzdálenosti (přepočet nejvýš při posunu o 25 m).
  const coords = location.coords;
  const roundedKey = coords ? `${coords.lat.toFixed(4)},${coords.lon.toFixed(4)}` : '';
  const byDistance = useMemo(() => {
    if (!coords) return null;
    return SPOTS.map((s) => ({ spot: s, d: distanceM(coords, s) })).sort((a, b) => a.d - b.d);
  }, [roundedKey, spotsVersion]);

  return {
    location,
    compass,
    profile,
    avatar: profile?.avatar ?? DEFAULT_AVATAR,
    activity,
    loadError,
    refresh,
    xp,
    level,
    streaks,
    badges: badgeList,
    visitedIds,
    byDistance,
    spots,
    addSpots,
    walk,
    walks,
    startWalk,
    rerouteWalk,
    finishWalk,
    renameSpot: (id: string, name: string) => {
      if (applySpotNames({ [id]: name })) setSpotsVersion((v) => v + 1);
    },
    days,
    challenge,
    challengesDone,
    milestones,
    startChallenge,
    home,
    startHome,
    updateHome,
    finishHome,
    importHome,
    place,
    setPlace,
    goSpots,
    goHomeTraining,
    quests,
    questState,
    questsReady: questState != null,
    difficulty: questState?.difficulty ?? null,
    setDifficulty,
    addHomeReps,
    claimQuest,
    tab,
    goTab,
    goRun,
    pendingRoute,
    setPendingRoute,
    stack,
    push,
    back,
    toasts,
    toast,
  };
}

export type AppState = ReturnType<typeof useAppState> & { location: LocationState };

const Ctx = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const state = useAppState();
  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp mimo AppProvider');
  return v;
}
