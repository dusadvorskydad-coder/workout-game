// Domácí tréninky dostupné každému. Vlastní plány si hráč načte ze své appky (viz lib/home.ts).
export type HomeExercise = {
  /** Kód cviku v plánu, např. B2. */
  c: string;
  name: string;
  sets: number;
  /** Opakování nebo výdrž, např. „12×“, „30 s na každou“. */
  reps: string;
  fig?: string;
  /** Pauza mezi stranami a po sérii (sekundy). */
  sideRest: number;
  rest: number;
  sides: boolean;
  weight?: string;
  startKg?: number;
  note?: string;
  why?: string;
  tempo?: string;
  intensity?: string;
  video?: string;
};
export type HomePlan = { id: string; name: string; sub: string; own?: boolean; ex: HomeExercise[] };

export const HOME_PLANS: HomePlan[] = [
  {
    id: 'telo',
    name: 'Celé tělo bez vybavení',
    sub: 'Stačí podlaha a zeď · asi 15 minut',
    ex: [
      { c: 'A1', name: 'Dřep', sets: 2, reps: '15×', fig: 'bwsquat', sideRest: 0, rest: 30, sides: false, note: 'Paty drž na zemi, kolena míří nad špičky.' },
      { c: 'A2', name: 'Klik', sets: 3, reps: '10×', fig: 'pushup', sideRest: 0, rest: 45, sides: false, note: 'Tělo v jedné rovině. Když nejde, dej kolena na zem.' },
      { c: 'B1', name: 'Hýžďový most', sets: 2, reps: '15×', fig: 'bridge', sideRest: 0, rest: 30, sides: false, note: 'Nahoře zatni zadek a vteřinu vydrž.' },
      { c: 'B2', name: 'Sed u zdi', sets: 2, reps: '30 s', fig: 'wallsit', sideRest: 0, rest: 45, sides: false, note: 'Záda na zdi, kolena zhruba do pravého úhlu.' },
      { c: 'C1', name: 'Plank na loktech', sets: 2, reps: '30 s', fig: 'plank', sideRest: 0, rest: 30, sides: false, note: 'Neprohýbej se v bedrech, zatni břicho.' },
      { c: 'C2', name: 'Výpony na špičky', sets: 2, reps: '20×', fig: 'bwcalf', sideRest: 0, rest: 30, sides: false, note: 'Pomalu dolů. Přidrž se zdi, když potřebuješ.' },
    ],
  },
  {
    id: 'cinky',
    name: 'S jednoručkami',
    sub: 'Ramena, paže, nohy, záda · asi 25 minut',
    ex: [
      { c: 'A1', name: 'Dřep s jednoručkami', sets: 3, reps: '12×', fig: 'squat', sideRest: 0, rest: 60, sides: false, note: 'Pomalu dolů, nahoru svižně.' },
      { c: 'A2', name: 'Rumunský mrtvý tah', sets: 3, reps: '10×', fig: 'rdl', sideRest: 0, rest: 60, sides: false, note: 'Zadek tlač dozadu, záda rovná.' },
      { c: 'B1', name: 'Tlak nad hlavu vsedě', sets: 3, reps: '10×', fig: 'ohp', sideRest: 0, rest: 60, sides: false, note: 'Záda rovně, dole jednoručky u ramen.' },
      { c: 'B2', name: 'Upažování', sets: 2, reps: '12×', fig: 'lat', sideRest: 0, rest: 45, sides: false, note: 'Lehká váha, jen do výšky ramen.' },
      { c: 'C1', name: 'Kladivový zdvih', sets: 3, reps: '10×', fig: 'hammer', sideRest: 0, rest: 45, sides: false, note: 'Lokty u těla, nehoupej se.' },
      { c: 'C2', name: 'Plank na loktech', sets: 2, reps: '45 s', fig: 'plank', sideRest: 0, rest: 45, sides: false },
    ],
  },
];
