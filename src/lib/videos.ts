// Výběr videa z telefonu a místní úložiště videí (IndexedDB), když neběží server.
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

export const MAX_VIDEO_S = 60;
export const MAX_VIDEO_MB = 50;

export type PickedVideo = { uri: string; durationS: number | null; mime: string };

export async function pickVideo(camera: boolean): Promise<PickedVideo | null> {
  if (camera) {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new Error('Bez přístupu ke kameře to nepůjde.');
  }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['videos'], videoMaxDuration: MAX_VIDEO_S, quality: 0.7 };
  const res = camera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  if (res.canceled || !res.assets?.[0]) return null;
  const a = res.assets[0];
  let durationS = a.duration ? a.duration / 1000 : null;
  if (durationS == null && Platform.OS === 'web') durationS = await webDuration(a.uri);
  if (durationS != null && durationS > MAX_VIDEO_S + 1) throw new Error(`Video je moc dlouhé (max ${MAX_VIDEO_S} s). Ořízni ho v telefonu a zkus znovu.`);
  if (a.fileSize && a.fileSize > MAX_VIDEO_MB * 1024 * 1024) throw new Error(`Video je moc velké (max ${MAX_VIDEO_MB} MB).`);
  return { uri: a.uri, durationS, mime: a.mimeType ?? 'video/mp4' };
}

function webDuration(uri: string): Promise<number | null> {
  return new Promise((ok) => {
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.onloadedmetadata = () => ok(isFinite(v.duration) ? v.duration : null);
    v.onerror = () => ok(null);
    v.src = uri;
  });
}

// ---------- Místní úložiště (web) ----------
function db(): Promise<IDBDatabase> {
  return new Promise((ok, fail) => {
    const r = indexedDB.open('workout-game-videos', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('videos');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(r.error);
  });
}
export async function localPutVideo(id: string, blob: Blob) {
  const d = await db();
  await new Promise<void>((ok, fail) => {
    const t = d.transaction('videos', 'readwrite');
    t.objectStore('videos').put(blob, id);
    t.oncomplete = () => ok();
    t.onerror = () => fail(new Error('V telefonu není místo na video.'));
  });
}
const urls = new Map<string, string>();
export async function localVideoUrl(id: string): Promise<string | null> {
  if (urls.has(id)) return urls.get(id)!;
  const d = await db();
  const blob = await new Promise<Blob | undefined>((ok) => {
    const r = d.transaction('videos').objectStore('videos').get(id);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ok(undefined);
  });
  if (!blob) return null;
  const u = URL.createObjectURL(blob);
  urls.set(id, u);
  return u;
}
