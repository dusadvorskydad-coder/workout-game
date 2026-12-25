// Barevné motivy. Zvolený motiv se načte při startu, ještě než se vytvoří styly obrazovek.
// Na webu je uložený v localStorage, změna motivu stránku znovu načte.

import { Platform } from 'react-native';

export type Palette = {
  bg: string;
  card: string;
  cardAlt: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  accentText: string;
  danger: string;
  gold: string;
  xp: string;
  water: string;
  afa: string;
  /** Tmavý, nebo světlý motiv (stavový řádek, stíny). */
  dark: boolean;
};

export type ThemeId = 'stezka' | 'tma' | 'svetly' | 'modrocerveny' | 'ocean' | 'les' | 'zapad' | 'kontrast' | 'fialovy';

export const THEMES: { id: ThemeId; name: string; palette: Palette }[] = [
  {
    // Výchozí: barvy skutečné fit stezky (červená z cedule a hrazd, zelená ze sloupků).
    id: 'stezka',
    name: 'Fit stezka',
    palette: { bg: '#edf0ea', card: '#ffffff', cardAlt: '#e1e6dc', border: '#c6cec1', text: '#16201a', muted: '#526058', accent: '#a5243b', accentText: '#ffffff', danger: '#b83a00', gold: '#8a5a00', xp: '#1c5f47', water: '#0b679d', afa: '#c4121a', dark: false },
  },
  {
    id: 'tma',
    name: 'Noční hřiště',
    palette: { bg: '#0b1110', card: '#141c1a', cardAlt: '#1d2724', border: '#28342f', text: '#f2f6f4', muted: '#93a39b', accent: '#b6f23c', accentText: '#141a05', danger: '#ff6b5e', gold: '#ffc83d', xp: '#8b7bff', water: '#4cc9f0', afa: '#e3161b', dark: true },
  },
  {
    id: 'svetly',
    name: 'Bílý s černým písmem',
    palette: { bg: '#f5f6f4', card: '#ffffff', cardAlt: '#eceee9', border: '#d9ddd5', text: '#111512', muted: '#5b645e', accent: '#1f8a3b', accentText: '#ffffff', danger: '#c62828', gold: '#a86d00', xp: '#5b45d6', water: '#0277bd', afa: '#d0101a', dark: false },
  },
  {
    id: 'modrocerveny',
    name: 'Modrý s červenou',
    palette: { bg: '#0a1838', card: '#11234d', cardAlt: '#18305f', border: '#25407a', text: '#f3f6ff', muted: '#a3b2d6', accent: '#ff3b47', accentText: '#ffffff', danger: '#ff8a80', gold: '#ffd54f', xp: '#9fa8ff', water: '#4fc3f7', afa: '#ff3b47', dark: true },
  },
  {
    id: 'ocean',
    name: 'Oceán',
    palette: { bg: '#04161f', card: '#0a2431', cardAlt: '#103242', border: '#1b4558', text: '#eefaff', muted: '#8fb4c4', accent: '#22d3ee', accentText: '#03222b', danger: '#ff7a6b', gold: '#ffcf5c', xp: '#a78bfa', water: '#7dd3fc', afa: '#ef233c', dark: true },
  },
  {
    id: 'les',
    name: 'Les',
    palette: { bg: '#f1f5ec', card: '#ffffff', cardAlt: '#e3ecd9', border: '#cad8bb', text: '#13200f', muted: '#566650', accent: '#2e7d32', accentText: '#ffffff', danger: '#c62828', gold: '#9a6700', xp: '#6a4bc4', water: '#0277bd', afa: '#c8102e', dark: false },
  },
  {
    id: 'zapad',
    name: 'Západ slunce',
    palette: { bg: '#1a0f14', card: '#26161d', cardAlt: '#331e27', border: '#4a2b38', text: '#fff3ee', muted: '#c4a3a8', accent: '#ff8a3d', accentText: '#2a1000', danger: '#ff6b81', gold: '#ffd166', xp: '#c3a6ff', water: '#5ed1f5', afa: '#ff2e3d', dark: true },
  },
  {
    id: 'kontrast',
    name: 'Vysoký kontrast',
    palette: { bg: '#000000', card: '#0d0d0d', cardAlt: '#1a1a1a', border: '#5c5c5c', text: '#ffffff', muted: '#d0d0d0', accent: '#ffe600', accentText: '#000000', danger: '#ff5c5c', gold: '#ffe600', xp: '#b9a8ff', water: '#5fd7ff', afa: '#ff3030', dark: true },
  },
  {
    id: 'fialovy',
    name: 'Fialový neon',
    palette: { bg: '#120c22', card: '#1c1433', cardAlt: '#261c44', border: '#3a2d63', text: '#f6f2ff', muted: '#ab9fcc', accent: '#e040fb', accentText: '#ffffff', danger: '#ff6e6e', gold: '#ffd54f', xp: '#7cdcff', water: '#4dd0e1', afa: '#ff1744', dark: true },
  },
];

const STORAGE_KEY = 'workout-game/v2/theme';

function initialTheme(): ThemeId {
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    const id = localStorage.getItem(STORAGE_KEY) as ThemeId | null;
    if (id && THEMES.some((t) => t.id === id)) return id;
  }
  return 'stezka';
}

export const themeId: ThemeId = initialTheme();
export const colors: Palette = { ...THEMES.find((t) => t.id === themeId)!.palette };

// Barva lišty prohlížeče podle motivu.
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', colors.bg);
}

/** Uloží motiv a na webu znovu načte stránku, aby se přebarvilo všechno. */
export function chooseTheme(id: ThemeId) {
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, id);
    window.location.reload();
  }
}

/** Barva s průhledností, např. alpha(colors.accent, 0.3). */
export function alpha(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export const radius = { sm: 6, md: 10, lg: 14, pill: 999 };

export const shadow = {
  shadowColor: '#000',
  shadowOpacity: colors.dark ? 0.35 : 0.12,
  shadowRadius: 16,
  shadowOffset: { width: 0, height: 6 },
  elevation: 8,
};
