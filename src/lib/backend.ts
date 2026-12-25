// Napojení na Supabase: účty, check-iny, výsledky, hodnocení, fotky a trenér AFA.
//
// Zapne se, když jsou v souboru .env vyplněné EXPO_PUBLIC_SUPABASE_URL
// a EXPO_PUBLIC_SUPABASE_KEY. Bez nich se ukládá jen do zařízení
// (fotky, e-mail a chat s trenérem pak nejsou k dispozici).

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import type { Answers } from '../data/afa';
import type { Activity, Avatar, Challenge, CheckIn, Photo, Profile, Rating, Result, Run, Spot, Video } from '../types';
import { MAX_VIDEO_MB, localPutVideo, localVideoUrl } from './videos';
import { pragueDay } from './game';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;

export let supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        auth: {
          storage: AsyncStorage,
          autoRefreshToken: true,
          persistSession: true,
          // Na webu se přihlášení dokončí po kliknutí na odkaz z e-mailu.
          detectSessionInUrl: Platform.OS === 'web',
        },
      })
    : null;

export let isOnline = supabase != null;
/** Server je nastavený, ale neodpovídá: aplikace jede v místním režimu. */
export let serverDown = false;

let connecting: Promise<void> | null = null;
/**
 * Ověří, že server odpovídá a je celý nastavený (databáze ze setup.sql a anonymní přihlášení).
 * Když ne, přepne aplikaci do místního režimu, aby šla používat i tak.
 */
export function connect(): Promise<void> {
  if (!supabase || !url || !key) return Promise.resolve();
  connecting ??= (async () => {
    try {
      const ask = async (path: string, init: RequestInit = {}) => {
        const res = await fetch(url + path, { ...init, headers: { apikey: key, 'content-type': 'application/json' }, signal: AbortSignal.timeout(7000) });
        if (!res.ok) throw new Error(String(res.status));
        return res.json();
      };
      const [settings, version] = await Promise.all([ask('/auth/v1/settings'), ask('/rest/v1/rpc/app_version', { method: 'POST', body: '{}' })]);
      if (!(version >= 3)) throw new Error('version');
      if (!settings?.external?.anonymous_users && !(await supabase!.auth.getSession()).data.session) throw new Error('anonymous');
    } catch {
      supabase = null;
      isOnline = false;
      serverDown = true;
    }
  })();
  return connecting;
}
const PHOTO_BUCKET = 'spot-photos';
const OFFLINE = 'Funguje jen s připojením k serveru.';
const NET = 'Zkontroluj připojení a zkus to znovu.';

export const DEFAULT_AVATAR: Avatar = { skin: 1, hair: 0, hairColor: 0, shirt: 0, extra: 0 };

function randomNickname() {
  return `Sportovec${Math.floor(1000 + Math.random() * 9000)}`;
}

// ---------- Místní úložiště (bez serveru) ----------

const LOCAL = 'workout-game/v2/';
async function localGet<T>(name: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(LOCAL + name);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
async function localSet(name: string, value: unknown) {
  await AsyncStorage.setItem(LOCAL + name, JSON.stringify(value));
  // Co se zapíše bez serveru, se při dalším spojení pošle.
  if (!supabase && ACTIVITY_KEYS.includes(name)) await AsyncStorage.setItem(LOCAL + 'unsent', 'true');
}
const ACTIVITY_KEYS = ['checkins', 'results', 'ratings', 'runs'];
const LOCAL_USER = 'local';
type LocalProfile = { nickname: string; avatar: Avatar };

// ---------- Účet ----------

let userPromise: Promise<string> | null = null;
/** Komu patří načtený účet; opakované hlášení o stejném přihlášení se pak přeskočí. */
let currentId: string | null = null;
let signingIn = false;

/** Vrátí ID hráče; při prvním spuštění založí anonymní účet a profil. */
export function ensureUser(): Promise<string> {
  if (!supabase) return Promise.resolve(LOCAL_USER);
  if (!userPromise) {
    userPromise = (async () => {
      const { data: current } = await supabase.auth.getSession();
      let id = current.session?.user.id;
      if (!id) {
        signingIn = true;
        const { data, error } = await supabase.auth.signInAnonymously().finally(() => (signingIn = false));
        if (error || !data.user) throw new Error(`Nepodařilo se přihlásit. ${NET}`);
        id = data.user.id;
      }
      currentId = id;
      const { data: profile } = await supabase.from('profiles').select('id').eq('id', id).maybeSingle();
      if (!profile) {
        // Nový účet převezme přezdívku a postavičku z telefonu. Přezdívka musí být unikátní; při kolizi zkusí jinou.
        const mine = await localGet<LocalProfile | null>('profile', null);
        const wanted = mine?.nickname?.trim().slice(0, 20);
        for (let i = 0; i < 6; i++) {
          const nickname = !wanted || i > 3 ? randomNickname() : i === 0 ? wanted : `${wanted.slice(0, 17)}${Math.floor(10 + Math.random() * 90)}`;
          const { error } = await supabase.from('profiles').insert({ id, nickname });
          if (!error) {
            if (mine?.avatar) await supabase.from('profiles').update({ avatar: { ...mine.avatar, photo: null } }).eq('id', id);
            break;
          }
          if (error.code !== '23505') throw new Error(`Účet se nepodařilo založit. ${NET}`);
        }
      }
      return id;
    })().catch((e) => {
      userPromise = null;
      throw e;
    });
  }
  return userPromise;
}

export async function loadProfile(): Promise<Profile> {
  if (!supabase) {
    const p = await localGet<{ nickname: string; avatar: Avatar } | null>('profile', null);
    const profile = { nickname: p?.nickname || randomNickname(), avatar: { ...DEFAULT_AVATAR, ...(p?.avatar ?? {}) } };
    if (!p?.nickname) await localSet('profile', profile);
    return { id: LOCAL_USER, ...profile, email: null, premiumUntil: null, isCoach: false };
  }
  const id = await ensureUser();
  const [{ data: user }, { data, error }, { data: coach }, { data: membership }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from('profiles').select('nickname, avatar').eq('id', id).single(),
    supabase.from('coaches').select('user_id').eq('user_id', id).maybeSingle(),
    supabase.from('memberships').select('premium_until').eq('user_id', id).maybeSingle(),
  ]);
  if (error) throw new Error(`Profil se nepodařilo načíst. ${NET}`);
  // Obrázek postavy s obličejem zůstává jen v telefonu.
  const mine = await localGet<LocalProfile | null>('profile', null);
  const avatar: Avatar = { ...DEFAULT_AVATAR, ...(data.avatar ?? {}), photo: mine?.avatar?.photo ?? null };
  await localSet('profile', { nickname: data.nickname, avatar });
  return {
    id,
    nickname: data.nickname,
    avatar,
    email: user.user?.email ?? null,
    premiumUntil: membership?.premium_until ?? null,
    isCoach: !!coach,
  };
}

export async function saveProfile(change: { nickname?: string; avatar?: Avatar }): Promise<void> {
  if (change.nickname != null) {
    const n = change.nickname.trim();
    if (n.length < 2 || n.length > 20) throw new Error('Přezdívka musí mít 2 až 20 znaků.');
    change = { ...change, nickname: n };
  }
  // Nezadané položky se nemění (undefined by jinak přepsalo uloženou hodnotu).
  change = Object.fromEntries(Object.entries(change).filter(([, v]) => v !== undefined));
  if (!supabase) {
    const p = await localGet('profile', { nickname: randomNickname(), avatar: DEFAULT_AVATAR });
    await localSet('profile', { ...p, ...change });
    return;
  }
  const id = await ensureUser();
  const sent = change.avatar ? { ...change, avatar: { ...change.avatar, photo: null } } : change;
  const { error } = await supabase.from('profiles').update(sent).eq('id', id);
  if (error) {
    if (error.code === '23505') throw new Error('Tahle přezdívka je obsazená, zvol jinou.');
    throw new Error(`Profil se nepodařilo uložit. ${NET}`);
  }
  await localSet('profile', { ...(await localGet('profile', {})), ...change });
}

function redirectUrl(): string | undefined {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
  return window.location.origin + window.location.pathname;
}

/** Přidá k účtu e-mail. Supabase pošle potvrzovací odkaz. */
export async function linkEmail(email: string): Promise<void> {
  if (!supabase) throw new Error(OFFLINE);
  await ensureUser();
  const { error } = await supabase.auth.updateUser({ email: email.trim() }, { emailRedirectTo: redirectUrl() });
  if (error) {
    if (/already|registered|exists/i.test(error.message))
      throw new Error('Tento e-mail už má jiný účet. Použij „Přihlásit se e-mailem“.');
    if (/rate|seconds/i.test(error.message)) throw new Error('Moc pokusů za sebou, zkus to za chvíli.');
    throw new Error(`E-mail se nepodařilo uložit. ${NET}`);
  }
}

/** Přihlášení na jiném zařízení odkazem z e-mailu. */
export async function signInWithEmail(email: string): Promise<void> {
  if (!supabase) throw new Error(OFFLINE);
  const { error } = await supabase.auth.signInWithOtp({
    email: email.trim(),
    options: { shouldCreateUser: false, emailRedirectTo: redirectUrl() },
  });
  if (error) {
    if (/not found|signups/i.test(error.message)) throw new Error('K tomuto e-mailu žádný účet není.');
    if (/rate|seconds/i.test(error.message)) throw new Error('Moc pokusů za sebou, zkus to za chvíli.');
    throw new Error(`Odkaz se nepodařilo poslat. ${NET}`);
  }
}

export async function signOut(): Promise<void> {
  userPromise = null;
  await supabase?.auth.signOut();
}

export function onAuthChange(callback: () => void): () => void {
  if (!supabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    if (signingIn || (event === 'SIGNED_IN' && session?.user.id === currentId)) return;
    if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
      userPromise = null;
      callback();
    }
  });
  return () => data.subscription.unsubscribe();
}

// ---------- Výsledky ----------

type ResultRow = {
  id: string;
  spot_id: string;
  challenge_id: string;
  user_id: string;
  value: number;
  verified: boolean;
  created_at: string;
  profiles: { nickname: string } | { nickname: string }[] | null;
};
const RESULT_COLUMNS = 'id, spot_id, challenge_id, user_id, value, verified, created_at, profiles(nickname)';

function toResult(row: ResultRow): Result {
  const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
  return {
    id: row.id,
    spotId: row.spot_id,
    challengeId: row.challenge_id,
    userId: row.user_id,
    nickname: profile?.nickname ?? 'Neznámý',
    value: row.value,
    at: row.created_at,
    verified: row.verified,
  };
}

/** Výsledky na jednom hřišti v aktuální sezóně (měsíci). */
export async function loadSpotResults(spotId: string, now = new Date()): Promise<Result[]> {
  if (!supabase) {
    const all = await localGet<Result[]>('results', []);
    return all.filter((r) => r.spotId === spotId);
  }
  const seasonStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const { data, error } = await supabase
    .from('results')
    .select(RESULT_COLUMNS)
    .eq('spot_id', spotId)
    .gte('created_at', seasonStart)
    .order('created_at')
    .limit(2000);
  if (error) throw new Error(`Žebříček se nepodařilo načíst. ${NET}`);
  return (data as unknown as ResultRow[]).map(toResult);
}

export async function submitResult(input: { spotId: string; challengeId: string; value: number; verified: boolean }): Promise<Result> {
  if (!supabase) {
    const profile = await loadProfile();
    const saved: Result = {
      ...input,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      userId: LOCAL_USER,
      nickname: profile.nickname,
      at: new Date().toISOString(),
    };
    await localSet('results', [...(await localGet<Result[]>('results', [])), saved]);
    return saved;
  }
  await ensureUser();
  const { data, error } = await supabase
    .from('results')
    .insert({ spot_id: input.spotId, challenge_id: input.challengeId, value: Math.round(input.value), verified: input.verified })
    .select(RESULT_COLUMNS)
    .single();
  if (error) throw new Error(`Výsledek se nepodařilo uložit. ${NET}`);
  return toResult(data as unknown as ResultRow);
}

// ---------- Check-in ----------

/** Zapíše návštěvu hřiště. Vrací false, když už dnes byla zapsaná. */
export async function checkIn(spotId: string): Promise<boolean> {
  if (!supabase) {
    const all = await localGet<CheckIn[]>('checkins', []);
    const day = pragueDay();
    if (all.some((c) => c.spotId === spotId && c.day === day)) return false;
    await localSet('checkins', [...all, { spotId, day, at: new Date().toISOString() }]);
    return true;
  }
  await ensureUser();
  const { error } = await supabase.from('checkins').insert({ spot_id: spotId });
  if (error) {
    if (error.code === '23505') return false;
    throw new Error(`Check-in se nepodařilo uložit. ${NET}`);
  }
  return true;
}

// ---------- Moje aktivita ----------

async function localActivity(): Promise<Activity> {
  const [checkins, results, ratings, runs] = await Promise.all([
    localGet<CheckIn[]>('checkins', []),
    localGet<Result[]>('results', []),
    localGet<Rating[]>('ratings', []),
    localGet<Run[]>('runs', []),
  ]);
  return { checkins, results, ratings, photos: [], runs, seasonWins: 0 };
}

export async function loadActivity(): Promise<Activity> {
  const local = await localActivity();
  if (!supabase) return local;
  const id = await ensureUser();
  // Postup zapsaný bez serveru se nejdřív pošle. Když to nejde, platí dál to, co je v telefonu.
  if (await localGet('unsent', true)) {
    const { checkins, results, ratings, runs } = local;
    if (checkins.length + results.length + ratings.length + runs.length) {
      const { error } = await supabase.rpc('import_progress', { p: { checkins, results, ratings, runs: runs.map((r) => ({ ...r, path: undefined })) } });
      if (error) return local;
    }
    await localSet('unsent', false);
  }
  const [c, r, ra, p, w, ru] = await Promise.all([
    supabase.from('checkins').select('spot_id, day, created_at').eq('user_id', id).limit(5000),
    supabase.from('results').select(RESULT_COLUMNS).eq('user_id', id).limit(5000),
    supabase.from('ratings').select('spot_id, stars').eq('user_id', id).limit(5000),
    supabase.from('photos').select('id, spot_id, path, user_id, created_at').eq('user_id', id).limit(1000),
    supabase.rpc('season_wins', { uid: id }),
    supabase.from('runs').select('id, started_at, duration_s, distance_m, route_id').eq('user_id', id).order('started_at', { ascending: false }).limit(500),
  ]);
  if (c.error || r.error || ra.error || p.error || ru.error) throw new Error(`Aktivitu se nepodařilo načíst. ${NET}`);
  // Trasy běhů zná jen telefon, kde se běželo.
  const paths = new Map(local.runs.map((x) => [Date.parse(x.at), x.path]));
  const activity: Activity = {
    checkins: c.data.map((x) => ({ spotId: x.spot_id, day: x.day, at: x.created_at })),
    results: (r.data as unknown as ResultRow[]).map(toResult),
    ratings: ra.data.map((x) => ({ spotId: x.spot_id, stars: x.stars })),
    photos: p.data.map(toPhoto),
    runs: (ru.data ?? []).map((x) => ({ id: String(x.id), at: x.started_at, durationS: x.duration_s, distanceM: x.distance_m, routeId: x.route_id, path: paths.get(Date.parse(x.started_at)) ?? [] })),
    seasonWins: typeof w.data === 'number' ? w.data : 0,
  };
  // Kopie v telefonu, aby byl postup vidět i při výpadku serveru.
  try {
    for (const k of ['checkins', 'results', 'ratings', 'runs'] as const) await localSet(k, activity[k]);
  } catch {}
  return activity;
}

// ---------- Hodnocení ----------

export type SpotRating = { average: number | null; count: number; mine: number | null };

export async function loadRating(spotId: string): Promise<SpotRating> {
  if (!supabase) {
    const mine = (await localGet<Rating[]>('ratings', [])).find((r) => r.spotId === spotId)?.stars ?? null;
    return { average: mine, count: mine == null ? 0 : 1, mine };
  }
  const id = await ensureUser();
  const { data, error } = await supabase.from('ratings').select('user_id, stars').eq('spot_id', spotId).limit(5000);
  if (error) throw new Error(`Hodnocení se nepodařilo načíst. ${NET}`);
  const count = data.length;
  const average = count ? data.reduce((s, r) => s + r.stars, 0) / count : null;
  return { average, count, mine: data.find((r) => r.user_id === id)?.stars ?? null };
}

export async function rateSpot(spotId: string, stars: number): Promise<void> {
  if (!supabase) {
    const all = (await localGet<Rating[]>('ratings', [])).filter((r) => r.spotId !== spotId);
    await localSet('ratings', [...all, { spotId, stars }]);
    return;
  }
  const id = await ensureUser();
  const { error } = await supabase
    .from('ratings')
    .upsert({ user_id: id, spot_id: spotId, stars }, { onConflict: 'user_id,spot_id' });
  if (error) throw new Error(`Hodnocení se nepodařilo uložit. ${NET}`);
}

// ---------- Fotky ----------

type PhotoRow = { id: string; spot_id: string; path: string; user_id: string; created_at: string };

function toPhoto(row: PhotoRow): Photo {
  const { data } = supabase!.storage.from(PHOTO_BUCKET).getPublicUrl(row.path);
  return { id: row.id, spotId: row.spot_id, url: data.publicUrl, userId: row.user_id, at: row.created_at };
}

type LocalPhoto = Photo;

/** Zmenší fotku a vrátí ji jako data URL (pro uložení v telefonu bez serveru). */
async function toSmallDataUrl(uri: string, max = 900): Promise<string> {
  if (Platform.OS !== 'web') return uri;
  const img = await new Promise<HTMLImageElement>((ok, fail) => {
    const i = new window.Image();
    i.onload = () => ok(i);
    i.onerror = () => fail(new Error('Fotku se nepodařilo načíst.'));
    i.src = uri;
  });
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * k);
  c.height = Math.round(img.height * k);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.72);
}

export async function loadPhotos(spotId: string): Promise<Photo[]> {
  // Fotky pořízené bez serveru zůstávají jen v telefonu, samy se nezveřejní.
  const mine = (await localGet<LocalPhoto[]>('photos', [])).filter((p) => p.spotId === spotId).reverse();
  if (!supabase) return mine;
  const me = await ensureUser();
  const { data, error } = await supabase
    .from('photos')
    .select('id, spot_id, path, user_id, created_at')
    .eq('spot_id', spotId)
    .order('created_at', { ascending: false })
    .limit(30);
  if (error) throw new Error(`Fotky se nepodařilo načíst. ${NET}`);
  return [...data.map(toPhoto), ...mine.map((p) => ({ ...p, userId: me }))];
}

/** Nahraje fotku (už zmenšenou JPEG) ke hřišti. */
export async function uploadPhoto(spotId: string, fileUri: string): Promise<Photo> {
  if (!supabase) {
    // Místní režim: fotka zůstane uložená v telefonu.
    const url = await toSmallDataUrl(fileUri);
    const photo: LocalPhoto = { id: String(Date.now()), spotId, url, userId: 'me', at: new Date().toISOString() };
    const all = await localGet<LocalPhoto[]>('photos', []);
    try {
      await localSet('photos', [...all, photo]);
    } catch {
      await localSet('photos', [...all.slice(-10), photo]); // plné úložiště: nech jen posledních pár fotek
    }
    return photo;
  }
  const id = await ensureUser();
  const blob = await (await fetch(fileUri)).blob();
  if (blob.size > 5 * 1024 * 1024) throw new Error('Fotka je moc velká (víc než 5 MB).');
  const path = `${id}/${spotId}/${Date.now()}.jpg`;
  const upload = await supabase.storage.from(PHOTO_BUCKET).upload(path, blob, { contentType: 'image/jpeg' });
  if (upload.error) throw new Error(`Fotku se nepodařilo nahrát. ${NET}`);
  const { data, error } = await supabase
    .from('photos')
    .insert({ spot_id: spotId, path })
    .select('id, spot_id, path, user_id, created_at')
    .single();
  if (error) throw new Error(`Fotku se nepodařilo uložit. ${NET}`);
  return toPhoto(data);
}

/** Nahlásí nevhodnou fotku. Po třech nahlášeních se skryje. */
export async function reportPhoto(photoId: string): Promise<void> {
  if (!supabase) throw new Error(OFFLINE);
  await ensureUser();
  const { error } = await supabase.from('photo_reports').insert({ photo_id: photoId });
  if (error && error.code !== '23505') throw new Error(`Nahlášení se nepovedlo. ${NET}`);
}

// ---------- Trenér AFA ----------

export function isPremium(profile: Profile | null): boolean {
  return !!profile?.premiumUntil && new Date(profile.premiumUntil) > new Date();
}

export async function loadIntake(): Promise<Answers | null> {
  if (!supabase) return localGet<Answers | null>('intake', null);
  const id = await ensureUser();
  const { data, error } = await supabase.from('coach_intake').select('answers').eq('user_id', id).maybeSingle();
  if (error) throw new Error(`Dotazník se nepodařilo načíst. ${NET}`);
  return (data?.answers as Answers) ?? localGet<Answers | null>('intake', null);
}

export async function saveIntake(answers: Answers): Promise<void> {
  if (!supabase) return localSet('intake', answers);
  const id = await ensureUser();
  const { error } = await supabase
    .from('coach_intake')
    .upsert({ user_id: id, answers }, { onConflict: 'user_id' });
  if (error) throw new Error(`Dotazník se nepodařilo uložit. ${NET}`);
}

export async function requestPremium(note: string): Promise<void> {
  if (!supabase) throw new Error(OFFLINE);
  await ensureUser();
  const { error } = await supabase.from('premium_requests').insert({ note: note.slice(0, 500) });
  if (error && error.code !== '23505') throw new Error(`Žádost se nepodařilo odeslat. ${NET}`);
}

export type Message = { id: string; clientId: string; senderId: string; body: string; at: string };

export async function loadMessages(clientId?: string): Promise<Message[]> {
  if (!supabase) return [];
  const id = clientId ?? (await ensureUser());
  const { data, error } = await supabase
    .from('coach_messages')
    .select('id, client_id, sender_id, body, created_at')
    .eq('client_id', id)
    .order('created_at')
    .limit(500);
  if (error) throw new Error(`Zprávy se nepodařilo načíst. ${NET}`);
  return data.map((m) => ({ id: m.id, clientId: m.client_id, senderId: m.sender_id, body: m.body, at: m.created_at }));
}

export async function sendMessage(body: string, clientId?: string): Promise<void> {
  if (!supabase) throw new Error(OFFLINE);
  const id = await ensureUser();
  const { error } = await supabase.from('coach_messages').insert({ client_id: clientId ?? id, body: body.trim().slice(0, 4000) });
  if (error) throw new Error(`Zprávu se nepodařilo odeslat. ${NET}`);
}

export async function loadPlan(clientId?: string): Promise<{ body: string; at: string } | null> {
  if (!supabase) return null;
  const id = clientId ?? (await ensureUser());
  const { data, error } = await supabase.from('coach_plans').select('body, updated_at').eq('client_id', id).maybeSingle();
  if (error) throw new Error(`Plán se nepodařilo načíst. ${NET}`);
  return data ? { body: data.body, at: data.updated_at } : null;
}

export async function savePlan(clientId: string, body: string): Promise<void> {
  if (!supabase) throw new Error(OFFLINE);
  await ensureUser();
  const { error } = await supabase.from('coach_plans').upsert({ client_id: clientId, body }, { onConflict: 'client_id' });
  if (error) throw new Error(`Plán se nepodařilo uložit. ${NET}`);
}

export type Client = { id: string; nickname: string; name: string; goal: string; premium: boolean; updatedAt: string };

/** Pro trenéry: klienti, kteří vyplnili dotazník. */
export async function loadClients(): Promise<Client[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('coach_intake')
    .select('user_id, answers, updated_at, profiles(nickname)')
    .order('updated_at', { ascending: false })
    .limit(500);
  if (error) throw new Error(`Klienty se nepodařilo načíst. ${NET}`);
  const { data: members } = await supabase.from('memberships').select('user_id, premium_until').limit(5000);
  const premium = new Set((members ?? []).filter((m) => new Date(m.premium_until) > new Date()).map((m) => m.user_id));
  return (data as any[]).map((row) => {
    const p = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    return {
      id: row.user_id,
      nickname: p?.nickname ?? '',
      name: row.answers?.jmeno ?? '',
      goal: row.answers?.cil ?? '',
      premium: premium.has(row.user_id),
      updatedAt: row.updated_at,
    };
  });
}

export async function loadClientIntake(clientId: string): Promise<Answers | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.from('coach_intake').select('answers').eq('user_id', clientId).maybeSingle();
  if (error) throw new Error(`Dotazník se nepodařilo načíst. ${NET}`);
  return (data?.answers as Answers) ?? null;
}


// ---------- Vlastní výzvy (zakládají členové s předplatným) ----------

type CustomRow = { id: string; spot_id: string; creator_id: string; name: string; description: string; kind: 'reps' | 'time'; better: 'higher' | 'lower'; profiles?: { nickname: string } | { nickname: string }[] | null };

export function customToChallenge(row: CustomRow): Challenge & { creator: string; creatorId: string } {
  const p = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
  return {
    id: `c-${row.id}`,
    name: row.name,
    kind: row.kind,
    better: row.better,
    summary: row.description,
    rules: row.description.split('\n').filter((l) => l.trim()),
    exercises: [],
    needs: [],
    creator: p?.nickname ?? 'člen',
    creatorId: row.creator_id,
  };
}

export async function loadCustomChallenges(spotId: string): Promise<ReturnType<typeof customToChallenge>[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('custom_challenges')
    .select('id, spot_id, creator_id, name, description, kind, better, profiles(nickname)')
    .eq('spot_id', spotId)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) return [];
  return (data as unknown as CustomRow[]).map(customToChallenge);
}

export async function createCustomChallenge(input: { spotId: string; name: string; description: string; kind: 'reps' | 'time'; better: 'higher' | 'lower' }): Promise<void> {
  if (!supabase) throw new Error(OFFLINE);
  await ensureUser();
  const name = input.name.trim();
  if (name.length < 3 || name.length > 60) throw new Error('Název musí mít 3 až 60 znaků.');
  const { error } = await supabase.from('custom_challenges').insert({
    spot_id: input.spotId,
    name,
    description: input.description.trim().slice(0, 1000),
    kind: input.kind,
    better: input.better,
  });
  if (error) {
    if (error.code === '42501') throw new Error('Vlastní výzvy můžou zakládat jen členové s předplatným.');
    throw new Error(`Výzvu se nepodařilo uložit. ${NET}`);
  }
}

// ---------- Běhy ----------

export async function saveRun(run: Omit<Run, 'id'>): Promise<void> {
  if (!supabase) {
    const all = await localGet<Run[]>('runs', []);
    await localSet('runs', [{ ...run, id: String(Date.now()) }, ...all].slice(0, 200));
    return;
  }
  await ensureUser();
  const { error } = await supabase.from('runs').insert({
    started_at: run.at,
    duration_s: Math.round(run.durationS),
    distance_m: Math.round(run.distanceM),
    route_id: run.routeId,
    path: run.path,
  });
  if (error) throw new Error(`Běh se nepodařilo uložit. ${NET}`);
}

// ---------- Hřiště přidaná hráči ----------

type UserSpotRow = { id: string; name: string; city: string | null; lat: number; lon: number; equipment: string[]; note: string };

function toUserSpot(r: UserSpotRow): Spot {
  return {
    id: `u-${r.id}`,
    name: r.name,
    city: r.city,
    district: null,
    lat: r.lat,
    lon: r.lon,
    radiusM: 40,
    stationCount: Math.max(1, r.equipment.length),
    equipment: r.equipment,
    amenities: { waterM: null, benches: 0, shelter: false, toilets: false, lit: false },
    addedByUser: true,
  };
}

export async function loadUserSpots(): Promise<Spot[]> {
  await connect();
  const mine = (await localGet<UserSpotRow[]>('user-spots', [])).map(toUserSpot);
  if (!supabase) return mine;
  const { data, error } = await supabase.from('user_spots').select('id, name, city, lat, lon, equipment, note').limit(5000);
  if (error) return mine;
  return [...(data as UserSpotRow[]).map(toUserSpot), ...mine];
}

export async function addUserSpot(input: { name: string; city: string | null; lat: number; lon: number; equipment: string[]; note: string }): Promise<Spot> {
  const name = input.name.trim();
  if (name.length < 3 || name.length > 60) throw new Error('Název musí mít 3 až 60 znaků.');
  const row = { ...input, name, note: input.note.trim().slice(0, 500), lat: Number(input.lat.toFixed(6)), lon: Number(input.lon.toFixed(6)) };
  if (!supabase) {
    const all = await localGet<UserSpotRow[]>('user-spots', []);
    const saved = { ...row, id: String(Date.now()) };
    await localSet('user-spots', [...all, saved]);
    return toUserSpot(saved);
  }
  await ensureUser();
  const { data, error } = await supabase.from('user_spots').insert(row).select('id, name, city, lat, lon, equipment, note').single();
  if (error) {
    if (error.code === '23505') throw new Error('Tady už hřiště je.');
    if (error.code === '42501' || error.code === 'P0001') throw new Error('Dnes jsi už přidal dost hřišť, zkus to zítra.');
    throw new Error(`Hřiště se nepodařilo uložit. ${NET}`);
  }
  return toUserSpot(data as UserSpotRow);
}

export type SpotPreview = { photo: string | null; rating: number | null; ratings: number };

/** Pro seznam hřišť: poslední fotka a průměrné hodnocení (jedním dotazem pro víc hřišť). */
export async function loadSpotPreviews(spotIds: string[]): Promise<Record<string, SpotPreview>> {
  const out: Record<string, SpotPreview> = {};
  if (spotIds.length === 0) return out;
  if (!supabase) {
    const all = await localGet<LocalPhoto[]>('photos', []);
    for (const id of spotIds) {
      const last = [...all].reverse().find((p) => p.spotId === id);
      if (last) out[id] = { photo: last.url, rating: null, ratings: 0 };
    }
    return out;
  }
  const [photos, ratings] = await Promise.all([
    supabase.from('photos').select('spot_id, path, created_at').in('spot_id', spotIds).order('created_at', { ascending: false }).limit(200),
    supabase.from('ratings').select('spot_id, stars').in('spot_id', spotIds).limit(2000),
  ]);
  for (const id of spotIds) out[id] = { photo: null, rating: null, ratings: 0 };
  for (const p of photos.data ?? []) {
    const o = out[p.spot_id];
    if (o && !o.photo) o.photo = supabase.storage.from(PHOTO_BUCKET).getPublicUrl(p.path).data.publicUrl;
  }
  const sums: Record<string, number> = {};
  for (const r of ratings.data ?? []) {
    const o = out[r.spot_id];
    if (!o) continue;
    o.ratings++;
    sums[r.spot_id] = (sums[r.spot_id] ?? 0) + r.stars;
  }
  for (const id of spotIds) if (out[id].ratings) out[id].rating = sums[id] / out[id].ratings;
  return out;
}

/** Názvy hřišť, které vybrali hráči (spot_id → název). */
export async function loadSpotNames(): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  if (supabase) {
    const { data } = await supabase.from('spot_top_names').select('spot_id, name').limit(10000);
    for (const r of data ?? []) out[r.spot_id] = r.name;
  }
  // Můj vlastní název má na mém telefonu přednost, dokud ho nepřehlasují ostatní.
  const mine = await localGet<Record<string, string>>('spot-names', {});
  for (const [id, n] of Object.entries(mine)) if (!out[id]) out[id] = n;
  return out;
}

/** Pojmenuje hřiště (můj hlas pro název). */
export async function setSpotName(spotId: string, name: string): Promise<void> {
  const n = name.trim().replace(/\s+/g, ' ');
  if (n.length < 3 || n.length > 60) throw new Error('Název musí mít 3 až 60 znaků.');
  const mine = await localGet<Record<string, string>>('spot-names', {});
  await localSet('spot-names', { ...mine, [spotId]: n });
  if (!supabase) return;
  const user_id = await ensureUser();
  const { error } = await supabase.from('spot_names').upsert({ spot_id: spotId, user_id, name: n, created_at: new Date().toISOString() });
  if (error) throw new Error(`Název se nepodařilo uložit. ${NET}`);
}

// ---------- Videa ----------
const VIDEO_BUCKET = 'spot-videos';
type VideoMeta = Omit<Video, 'url'>;

/** Videa na hřišti (ukázky i důkazy výsledků), nejnovější první. */
export async function loadVideos(spotId: string, challengeId?: string): Promise<Video[]> {
  const all = (await localGet<VideoMeta[]>('videos', [])).filter((v) => v.spotId === spotId && (!challengeId || v.challengeId === challengeId));
  const mine: Video[] = [];
  for (const v of all.reverse()) {
    const url = Platform.OS === 'web' ? await localVideoUrl(v.id) : null;
    if (url) mine.push({ ...v, url });
  }
  if (!supabase) return mine;
  let q = supabase.from('videos').select('id, spot_id, challenge_id, result_id, path, user_id, caption, duration_s, created_at, profiles(nickname)').eq('spot_id', spotId);
  if (challengeId) q = q.eq('challenge_id', challengeId);
  const { data, error } = await q.order('created_at', { ascending: false }).limit(30);
  if (error) throw new Error(`Videa se nepodařilo načíst. ${NET}`);
  const shared = (data ?? []).map((r: any) => ({
    id: r.id,
    spotId: r.spot_id,
    challengeId: r.challenge_id,
    resultId: r.result_id,
    url: supabase!.storage.from(VIDEO_BUCKET).getPublicUrl(r.path).data.publicUrl,
    userId: r.user_id,
    nickname: r.profiles?.nickname ?? 'Hráč',
    caption: r.caption ?? '',
    durationS: r.duration_s,
    at: r.created_at,
  }));
  return [...shared, ...mine];
}

/** Nahraje video k hřišti, případně jako důkaz výsledku. */
export async function uploadVideo(input: { spotId: string; challengeId?: string | null; resultId?: string | null; uri: string; mime: string; durationS: number | null; caption?: string }): Promise<Video> {
  const blob = await (await fetch(input.uri)).blob();
  if (blob.size > MAX_VIDEO_MB * 1024 * 1024) throw new Error(`Video je moc velké (max ${MAX_VIDEO_MB} MB).`);
  const meta = {
    spotId: input.spotId,
    challengeId: input.challengeId ?? null,
    resultId: input.resultId ?? null,
    caption: (input.caption ?? '').trim().slice(0, 140),
    durationS: input.durationS != null ? Math.round(input.durationS) : null,
    at: new Date().toISOString(),
  };
  if (!supabase) {
    const profile = await loadProfile();
    const id = `v${Date.now()}`;
    await localPutVideo(id, blob);
    const v: VideoMeta = { ...meta, id, userId: LOCAL_USER, nickname: profile.nickname };
    await localSet('videos', [...(await localGet<VideoMeta[]>('videos', [])), v]);
    return { ...v, url: (await localVideoUrl(id))! };
  }
  const uid = await ensureUser();
  const ext = input.mime.includes('quicktime') ? 'mov' : input.mime.includes('webm') ? 'webm' : 'mp4';
  const path = `${uid}/${input.spotId}/${Date.now()}.${ext}`;
  const up = await supabase.storage.from(VIDEO_BUCKET).upload(path, blob, { contentType: input.mime });
  if (up.error) throw new Error(`Video se nepodařilo nahrát. ${NET}`);
  const { data, error } = await supabase
    .from('videos')
    .insert({ spot_id: meta.spotId, challenge_id: meta.challengeId, result_id: meta.resultId, path, caption: meta.caption, duration_s: meta.durationS })
    .select('id')
    .single();
  if (error) throw new Error(`Video se nepodařilo uložit. ${NET}`);
  const profile = await loadProfile();
  return { ...meta, id: data.id, userId: uid, nickname: profile.nickname, url: supabase.storage.from(VIDEO_BUCKET).getPublicUrl(path).data.publicUrl };
}
