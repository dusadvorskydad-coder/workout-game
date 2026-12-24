import type { Challenge } from '../types';

const BAR = ['horizontal_bar', 'inclined_bar', 'monkey_bars', 'horizontal_ladder', 'wall_bars', 'rings'];
const DIP = ['parallel_bars', 'rings'];

export const CHALLENGES: Challenge[] = [
  {
    id: 'max-pullups',
    name: 'Maximum shybů',
    kind: 'reps',
    better: 'higher',
    summary: 'Kolik shybů dáš na jeden zátah.',
    rules: [
      'Začínáš ve visu s propnutými pažemi.',
      'Počítá se opakování, kdy se brada dostane nad hrazdu.',
      'Jakmile se pustíš hrazdy, pokus končí.',
    ],
    exercises: ['pullup'],
    needs: BAR,
  },
  {
    id: 'max-pushups',
    name: 'Maximum kliků',
    kind: 'reps',
    better: 'higher',
    summary: 'Kolik kliků dáš bez položení kolen.',
    rules: [
      'Tělo držíš po celou dobu v jedné rovině.',
      'Dole se hrudník dostane na šířku pěsti nad zem, nahoře propneš paže.',
      'Položení kolen nebo odpočinek delší než 3 sekundy pokus ukončí.',
    ],
    exercises: ['pushup'],
    needs: [],
  },
  {
    id: 'max-dips',
    name: 'Maximum dipů',
    kind: 'reps',
    better: 'higher',
    summary: 'Kolik dipů na bradlech dáš na jeden zátah.',
    rules: [
      'Dole jsou ramena pod úrovní loktů, nahoře propneš paže.',
      'Jakmile se dotkneš země, pokus končí.',
    ],
    exercises: ['dip'],
    needs: DIP,
  },
  {
    id: 'dead-hang',
    name: 'Vis na hrazdě',
    kind: 'time',
    better: 'higher',
    summary: 'Jak dlouho vydržíš viset na hrazdě.',
    rules: [
      'Stopky spusť ve chvíli, kdy se nohy odlepí od země.',
      'Visíš na obou rukou, bez přehmatávání.',
      'Stopky zastav, jakmile se pustíš nebo se dotkneš země.',
    ],
    exercises: ['hang'],
    needs: BAR,
  },
  {
    id: 'plank',
    name: 'Plank',
    kind: 'time',
    better: 'higher',
    summary: 'Jak dlouho vydržíš v planku na předloktích.',
    rules: [
      'Opora o předloktí a špičky, tělo v jedné rovině.',
      'Pokus končí, když se dotkneš země kolenem nebo se výrazně prohneš.',
    ],
    exercises: ['plank'],
    needs: [],
  },
  {
    id: 'stovka',
    name: 'Stovka na čas',
    kind: 'time',
    better: 'lower',
    summary: '20 shybů, 30 dipů a 50 kliků co nejrychleji.',
    rules: [
      'Celkem 20 shybů, 30 dipů a 50 kliků.',
      'Pořadí i rozdělení do sérií je na tobě.',
      'Stopky běží od prvního opakování do posledního, včetně odpočinku.',
    ],
    exercises: ['pullup', 'dip', 'pushup'],
    needs: [],
  },
];

/** Výzvy, které jdou na daném hřišti. Hřiště bez známého vybavení nabízí všechny. */
export function challengesFor(equipment: string[]): Challenge[] {
  if (equipment.length === 0) return CHALLENGES;
  return CHALLENGES.filter((c) => {
    if (c.id === 'stovka') return equipment.some((e) => BAR.includes(e)) && equipment.some((e) => DIP.includes(e));
    return c.needs.length === 0 || c.needs.some((n) => equipment.includes(n));
  });
}
