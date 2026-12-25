// Záloha postupu do souboru. Videa zůstávají v prohlížeči (IndexedDB) a v záloze nejsou.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { pragueDay } from './game';

const PREFIX = 'workout-game/v2/';
export const canBackup = Platform.OS === 'web';

/** Požádá prohlížeč, aby data hry sám nemazal. */
export function keepStorage() {
  if (canBackup) navigator.storage?.persist?.().catch(() => {});
}

export async function downloadBackup() {
  const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(PREFIX));
  const data: Record<string, string> = {};
  for (const k of keys) data[k] = (await AsyncStorage.getItem(k)) ?? '';
  const url = URL.createObjectURL(new Blob([JSON.stringify({ app: 'workout-game', v: 1, data })], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `workout-zaloha-${pragueDay()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/** Vrátí data ze souboru, nebo null, když to není záloha hry. */
export async function pickBackup(): Promise<Record<string, string> | null | undefined> {
  const file = await new Promise<File | undefined>((ok) => {
    const i = document.createElement('input');
    i.type = 'file';
    i.accept = 'application/json,.json';
    i.onchange = () => ok(i.files?.[0]);
    i.addEventListener('cancel', () => ok(undefined));
    i.click();
  });
  if (!file) return undefined;
  try {
    const j = JSON.parse(await file.text());
    if (j?.app !== 'workout-game' || j.v !== 1) return null;
    const entries = Object.entries(j.data ?? {}).filter(([k, v]) => k.startsWith(PREFIX) && typeof v === 'string');
    if (!entries.length) return null;
    for (const [k, v] of entries) if (/^[[{]/.test(v as string)) JSON.parse(v as string);
    return Object.fromEntries(entries) as Record<string, string>;
  } catch {
    return null;
  }
}

export async function restoreBackup(data: Record<string, string>) {
  const old = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(PREFIX));
  const before = await Promise.all(old.map(async (k) => [k, (await AsyncStorage.getItem(k)) ?? ''] as const));
  try {
    for (const k of old) await AsyncStorage.removeItem(k);
    for (const [k, v] of Object.entries(data)) await AsyncStorage.setItem(k, v);
  } catch (e) {
    // Nevešlo se to: vrať původní stav.
    for (const k of Object.keys(data)) await AsyncStorage.removeItem(k);
    for (const [k, v] of before) await AsyncStorage.setItem(k, v);
    throw e;
  }
  window.location.reload();
}
