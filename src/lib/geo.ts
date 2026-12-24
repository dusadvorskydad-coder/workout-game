import { Linking, Platform } from 'react-native';
import type { Spot } from '../types';

/** Tolerance kolem hřiště, ve které se výsledek počítá jako uložený na místě. */
export const CHECK_IN_TOLERANCE_M = 60;

export function distanceM(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const R = 6371000;
  const rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function isAtSpot(position: { lat: number; lon: number } | null, spot: Spot): boolean {
  if (!position) return false;
  return distanceM(position, spot) <= spot.radiusM + CHECK_IN_TOLERANCE_M;
}

export function formatDistance(m: number): string {
  if (m < 1000) return `${Math.max(10, Math.round(m / 10) * 10)} m`;
  if (m < 10000) return `${(m / 1000).toFixed(1).replace('.', ',')} km`;
  return `${Math.round(m / 1000)} km`;
}

/** Odhad chůze: vzdušná vzdálenost × 1,3 kvůli ulicím, 4,8 km/h. */
export function walkMinutes(m: number): number {
  return Math.max(1, Math.round((m * 1.3) / 80));
}

export function formatWalk(m: number): string {
  const min = walkMinutes(m);
  if (min < 60) return `${min} min pěšky`;
  const h = Math.floor(min / 60);
  return `${h} h ${min % 60} min pěšky`;
}

export type NavApp = 'mapy' | 'google' | 'apple';

export function navigationUrl(app: NavApp, spot: { lat: number; lon: number; name: string }): string {
  const { lat, lon } = spot;
  switch (app) {
    case 'mapy':
      return `https://mapy.com/fnc/v1/route?end=${lon},${lat}&routeType=foot_fast`;
    case 'google':
      return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}&travelmode=walking`;
    case 'apple':
      return `https://maps.apple.com/?daddr=${lat},${lon}&dirflg=w`;
  }
}

export function openNavigation(app: NavApp, spot: { lat: number; lon: number; name: string }) {
  const url = navigationUrl(app, spot);
  if (Platform.OS === 'web') window.open(url, '_blank', 'noopener');
  else Linking.openURL(url).catch(() => {});
}

/** Na iPhonu dává smysl nabízet Apple Mapy. */
export function isApple(): boolean {
  if (Platform.OS === 'ios') return true;
  if (Platform.OS !== 'web' || typeof navigator === 'undefined') return false;
  return /iPhone|iPad|Macintosh/.test(navigator.userAgent);
}

/** Směr z bodu a do bodu b ve stupních od severu (0–360). */
export function bearingDeg(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const r = Math.PI / 180;
  const y = Math.sin((b.lon - a.lon) * r) * Math.cos(b.lat * r);
  const x = Math.cos(a.lat * r) * Math.sin(b.lat * r) - Math.sin(a.lat * r) * Math.cos(b.lat * r) * Math.cos((b.lon - a.lon) * r);
  return ((Math.atan2(y, x) / r) + 360) % 360;
}
