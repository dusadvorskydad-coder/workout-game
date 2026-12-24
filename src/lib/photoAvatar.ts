// Rozbor fotky pro avatar (jen web): ořez obličeje a barvy pleti, vlasů a oblečení.
import { Platform } from 'react-native';
import { HAIR_COLORS, SHIRTS, SKINS } from './avatar';

export type PhotoAnalysis = { face: string; skin: number; hairColor: number; shirt: number };

type RGB = [number, number, number];
const hex = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const nearest = (c: RGB, list: string[]) => {
  let best = 0;
  let bestD = Infinity;
  list.forEach((h, i) => {
    const [r, g, b] = hex(h);
    const d = (r - c[0]) ** 2 * 0.3 + (g - c[1]) ** 2 * 0.59 + (b - c[2]) ** 2 * 0.11;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  return best;
};

/** Medián barev v obdélníku (zlomky šířky a výšky), odolný vůči odleskům a stínům. */
function median(ctx: CanvasRenderingContext2D, size: number, x0: number, y0: number, x1: number, y1: number): RGB {
  const d = ctx.getImageData(Math.round(x0 * size), Math.round(y0 * size), Math.max(1, Math.round((x1 - x0) * size)), Math.max(1, Math.round((y1 - y0) * size))).data;
  const ch: number[][] = [[], [], []];
  for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) ch[k].push(d[i + k]);
  return ch.map((a) => a.sort((p, q) => p - q)[a.length >> 1]) as RGB;
}

function loadImage(uri: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Fotku se nepodařilo otevřít.'));
    img.src = uri;
  });
}

/**
 * Předpokládá fotku obličeje zepředu (selfie): obličej zhruba uprostřed.
 * Vrací čtvercový výřez obličeje a nejbližší barvy z palet avatara.
 */
export async function analyzePhoto(uri: string): Promise<PhotoAnalysis | null> {
  if (Platform.OS !== 'web') return null;
  const img = await loadImage(uri);
  const side = Math.min(img.width, img.height) * 0.62;
  const cx = img.width / 2;
  const cy = img.height * 0.44;
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = S;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, cx - side / 2, cy - side / 2, side, side, 0, 0, S, S);
  const face = canvas.toDataURL('image/jpeg', 0.85);
  const skin = median(ctx, S, 0.38, 0.45, 0.62, 0.62); // tváře a nos
  const hair = median(ctx, S, 0.35, 0.02, 0.65, 0.12); // nad čelem

  // Oblečení: pruh pod obličejem na celé fotce.
  const full = document.createElement('canvas');
  full.width = full.height = 64;
  const fctx = full.getContext('2d', { willReadFrequently: true })!;
  fctx.drawImage(img, 0, 0, 64, 64);
  const shirt = median(fctx, 64, 0.3, 0.88, 0.7, 0.98);

  return { face, skin: nearest(skin, SKINS), hairColor: nearest(hair, HAIR_COLORS), shirt: nearest(shirt, SHIRTS) };
}
