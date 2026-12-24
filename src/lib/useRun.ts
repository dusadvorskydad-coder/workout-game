// Záznam běhu: GPS trasa, vzdálenost, čas, tempo a hlasová hlášení po kilometrech.

import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import * as Location from 'expo-location';
import { distanceM } from './geo';

export type RunPoint = { lat: number; lon: number; t: number };
export type RunStatus = 'idle' | 'running' | 'paused' | 'done';

const MAX_ACCURACY_M = 35;
const MAX_SPEED_MS = 12; // rychlejší skok je chyba GPS

export function formatPace(secPerKm: number | null): string {
  if (secPerKm == null || !isFinite(secPerKm) || secPerKm <= 0 || secPerKm > 3600) return '–:––';
  const m = Math.floor(secPerKm / 60);
  const s = Math.round(secPerKm % 60);
  return `${m}:${String(s === 60 ? 59 : s).padStart(2, '0')}`;
}

export function formatDuration(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

function speak(text: string) {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'cs-CZ';
  window.speechSynthesis.speak(u);
}

function paceWords(secPerKm: number): string {
  const m = Math.floor(secPerKm / 60);
  const s = Math.round(secPerKm % 60);
  return `${m} minut ${s} sekund na kilometr`;
}

export function useRun(opts: { voice: boolean }) {
  const [status, setStatus] = useState<RunStatus>('idle');
  const [points, setPoints] = useState<RunPoint[]>([]);
  const [distance, setDistance] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [speed, setSpeed] = useState<number | null>(null);
  const [splits, setSplits] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [startedAt, setStartedAt] = useState<string | null>(null);

  const sub = useRef<Location.LocationSubscription | null>(null);
  const wake = useRef<any>(null);
  const statusRef = useRef<RunStatus>('idle');
  const activeSince = useRef(0); // kdy naposledy začal běžet čas
  const banked = useRef(0); // naměřený čas před poslední pauzou (ms)
  const distRef = useRef(0);
  const lastKmAt = useRef(0); // čas (s) při posledním celém km
  const gap = useRef(false); // první bod po pauze jen naváže trasu
  const voiceRef = useRef(opts.voice);
  voiceRef.current = opts.voice;

  const activeSeconds = () => (banked.current + (statusRef.current === 'running' ? Date.now() - activeSince.current : 0)) / 1000;

  useEffect(() => {
    if (status !== 'running') return;
    const t = setInterval(() => setElapsed(activeSeconds()), 500);
    return () => clearInterval(t);
  }, [status]);

  const stopWatching = () => {
    sub.current?.remove();
    sub.current = null;
    wake.current?.release?.().catch?.(() => {});
    wake.current = null;
  };
  useEffect(() => stopWatching, []);

  const onPosition = useCallback((p: Location.LocationObject) => {
    if (statusRef.current !== 'running') return;
    const acc = p.coords.accuracy ?? 999;
    if (acc > MAX_ACCURACY_M) return;
    const point = { lat: p.coords.latitude, lon: p.coords.longitude, t: p.timestamp || Date.now() };
    setPoints((prev) => {
      const last = prev[prev.length - 1];
      if (last && gap.current) {
        gap.current = false;
      } else if (last) {
        const d = distanceM(last, point);
        const dt = Math.max(0.5, (point.t - last.t) / 1000);
        if (d / dt > MAX_SPEED_MS) return prev;
        if (d < 2) return prev;
        distRef.current += d;
        setDistance(distRef.current);
        setSpeed(p.coords.speed != null && p.coords.speed >= 0 ? p.coords.speed : d / dt);
        const km = Math.floor(distRef.current / 1000);
        const prevKm = Math.floor((distRef.current - d) / 1000);
        if (km > prevKm) {
          const now = activeSeconds();
          const split = now - lastKmAt.current;
          lastKmAt.current = now;
          setSplits((s) => [...s, split]);
          if (voiceRef.current) speak(`Kilometr ${km}. Tempo ${paceWords(split)}.`);
        }
      }
      return [...prev, point];
    });
  }, []);

  const start = useCallback(async () => {
    setError(null);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) throw new Error('Bez polohy běh zaznamenat nejde. Povol ji v nastavení prohlížeče.');
      sub.current = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.BestForNavigation, timeInterval: 1000, distanceInterval: 2 },
        onPosition,
      );
      // Na webu se při zhasnutém displeji poloha nezaznamenává: držíme ho rozsvícený.
      if (Platform.OS === 'web' && (navigator as any).wakeLock) {
        (navigator as any).wakeLock.request('screen').then((w: any) => (wake.current = w)).catch(() => {});
      }
      distRef.current = 0;
      banked.current = 0;
      lastKmAt.current = 0;
      activeSince.current = Date.now();
      statusRef.current = 'running';
      setPoints([]);
      setDistance(0);
      setElapsed(0);
      setSplits([]);
      setSpeed(null);
      setStartedAt(new Date().toISOString());
      setStatus('running');
      if (voiceRef.current) speak('Běh spuštěn. Hodně štěstí!');
    } catch (e: any) {
      setError(e.message ?? 'Běh se nepodařilo spustit.');
    }
  }, [onPosition]);

  const pause = useCallback(() => {
    banked.current += Date.now() - activeSince.current;
    statusRef.current = 'paused';
    setStatus('paused');
    setElapsed(activeSeconds());
    if (voiceRef.current) speak('Pauza.');
  }, []);

  const resume = useCallback(() => {
    activeSince.current = Date.now();
    statusRef.current = 'running';
    setStatus('running');
    gap.current = true; // úsek během pauzy se nepočítá
    if (voiceRef.current) speak('Pokračujeme.');
  }, []);

  const finish = useCallback(() => {
    if (statusRef.current === 'running') banked.current += Date.now() - activeSince.current;
    statusRef.current = 'done';
    setElapsed(banked.current / 1000);
    setStatus('done');
    stopWatching();
    if (voiceRef.current) speak(`Hotovo. ${(distRef.current / 1000).toFixed(2).replace('.', ',')} kilometru.`);
  }, []);

  const reset = useCallback(() => {
    statusRef.current = 'idle';
    setStatus('idle');
    setPoints([]);
    setDistance(0);
    setElapsed(0);
    setSplits([]);
  }, []);

  return { status, points, distance, elapsed, speed, splits, error, startedAt, start, pause, resume, finish, reset };
}

/** Trasa jako GPX soubor (import do Stravy, Garminu apod.). */
export function toGpx(points: RunPoint[], name: string): string {
  const pts = points
    .map((p) => `<trkpt lat="${p.lat.toFixed(6)}" lon="${p.lon.toFixed(6)}"><time>${new Date(p.t).toISOString()}</time></trkpt>`)
    .join('');
  return `<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="Workout hřiště" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>${name}</name><type>running</type><trkseg>${pts}</trkseg></trk></gpx>`;
}

export function downloadGpx(points: RunPoint[], name: string) {
  if (Platform.OS !== 'web') return;
  const blob = new Blob([toGpx(points, name)], { type: 'application/gpx+xml' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `beh-${new Date().toISOString().slice(0, 10)}.gpx`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/** Zmenší trasu na nejvýš max bodů. */
export function simplify(points: RunPoint[], max = 1500): [number, number][] {
  const step = Math.max(1, Math.ceil(points.length / max));
  return points.filter((_, i) => i % step === 0 || i === points.length - 1).map((p) => [Number(p.lon.toFixed(6)), Number(p.lat.toFixed(6))]);
}
