// Postavička hráče jako SVG. Stejný obrázek se používá v profilu i na mapě.

import type { Avatar } from '../types';

export const SKINS = ['#f6d3b3', '#e8b48c', '#c98b5e', '#8d5a3b', '#5c3a26'];
export const HAIR_COLORS = ['#2b1d14', '#6b4226', '#c9973f', '#e8d08a', '#b23a2b', '#2f3a8f'];
export const SHIRTS = ['#b6f23c', '#4cc9f0', '#ff6b5e', '#ffc83d', '#8b7bff', '#f2f6f4', '#1f2a26'];
export const HAIR_STYLES = ['Krátké', 'Ježek', 'Culík', 'Dlouhé', 'Pleš'];
export const EXTRAS = ['Nic', 'Čelenka', 'Kšiltovka', 'Brýle', 'Sluchátka', 'Čepice vytrvalce'];
/** Doplněk za dokončenou sezónní výzvu. */
export const REWARD_EXTRA = 5;

function hair(style: number, c: string): string {
  switch (style) {
    case 0:
      return `<path d="M30 40c0-14 9-22 20-22s20 8 20 22c-4-6-10-9-20-9s-16 3-20 9z" fill="${c}"/>`;
    case 1:
      return `<path d="M29 40l3-14 5 6 4-11 5 8 4-12 4 12 5-8 4 11 5-6 3 14c-6-5-12-7-21-7s-15 2-21 7z" fill="${c}"/>`;
    case 2:
      return `<path d="M30 40c0-14 9-22 20-22s20 8 20 22c-4-6-10-9-20-9s-16 3-20 9z" fill="${c}"/><path d="M68 34c8 2 10 12 6 20-1-7-4-11-8-13z" fill="${c}"/>`;
    case 3:
      return `<path d="M28 58c-2-26 8-40 22-40s24 14 22 40c-3-4-4-12-5-20-5-4-10-6-17-6s-12 2-17 6c-1 8-2 16-5 20z" fill="${c}"/>`;
    default:
      return '';
  }
}

function extra(kind: number, shirt: string): string {
  switch (kind) {
    case 1:
      return `<rect x="29" y="31" width="42" height="6" rx="3" fill="${shirt}"/>`;
    case 2:
      return `<path d="M29 36c0-12 9-19 21-19s21 7 21 19z" fill="${shirt}"/><rect x="48" y="33" width="30" height="5" rx="2.5" fill="${shirt}"/>`;
    case 3:
      return `<g fill="#11181a"><rect x="35" y="41" width="12" height="8" rx="3"/><rect x="53" y="41" width="12" height="8" rx="3"/><rect x="46" y="43" width="8" height="2"/></g>`;
    case 4:
      return `<path d="M28 46c0-16 10-25 22-25s22 9 22 25" fill="none" stroke="#11181a" stroke-width="4"/><rect x="24" y="42" width="8" height="12" rx="3" fill="${shirt}"/><rect x="68" y="42" width="8" height="12" rx="3" fill="${shirt}"/>`;
    case REWARD_EXTRA:
      return `<path d="M28 37c0-13 9-21 22-21s22 8 22 21z" fill="#a5243b"/><rect x="26" y="33" width="48" height="8" rx="4" fill="#f2f6f4"/><circle cx="50" cy="14" r="6" fill="#f2f6f4"/>`;
    default:
      return '';
  }
}

export function avatarSvg(a: Avatar, opts: { ring?: string } = {}): string {
  const skin = SKINS[a.skin % SKINS.length];
  const hc = HAIR_COLORS[a.hairColor % HAIR_COLORS.length];
  const shirt = SHIRTS[a.shirt % SHIRTS.length];
  const ring = opts.ring
    ? `<circle cx="50" cy="50" r="47" fill="#0b1110" stroke="${opts.ring}" stroke-width="5"/>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${ring}
<defs><clipPath id="c"><circle cx="50" cy="50" r="44"/></clipPath></defs>
<g clip-path="url(#c)">
<path d="M18 100c0-22 14-34 32-34s32 12 32 34z" fill="${shirt}"/>
<path d="M42 66h16v6c0 4-4 7-8 7s-8-3-8-7z" fill="${skin}"/>
<circle cx="50" cy="44" r="20" fill="${skin}"/>
${hair(a.hair, hc)}
<circle cx="42.5" cy="46" r="2.6" fill="#11181a"/><circle cx="57.5" cy="46" r="2.6" fill="#11181a"/>
<path d="M43 54c4 4 10 4 14 0" fill="none" stroke="#11181a" stroke-width="2.4" stroke-linecap="round"/>
${extra(a.extra, shirt === '#f2f6f4' ? '#ff6b5e' : shirt)}
</g></svg>`;
}

export function avatarDataUri(a: Avatar, opts?: { ring?: string }): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(avatarSvg(a, opts))}`;
}
