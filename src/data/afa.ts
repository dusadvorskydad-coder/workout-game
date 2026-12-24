// Dotazník All for Athletes (AFA) a osobní doporučení z něj.
// Otázky odpovídají vstupnímu dotazníku AFA; navíc je krok "Tvoje úroveň",
// ze kterého aplikace sama sestaví doporučený trénink.

import { EXERCISES } from './exercises';

export type Field =
  | { id: string; label: string; type: 'text' | 'email' | 'date' | 'number'; hint?: string; unit?: string; required?: boolean; optional?: boolean; placeholder?: string }
  | { id: string; label: string; type: 'area'; hint?: string; none?: boolean; required?: boolean }
  | { id: string; label: string; type: 'choice'; hint?: string; options: string[]; required?: boolean }
  | { id: string; label: string; type: 'consent'; text: string; required: true };

export type Step = { title: string; lead: string; fields: Field[] };

export const NONE = 'Žádné';

export const AFA_STEPS: Step[] = [
  {
    title: 'Osobní údaje',
    lead: 'Základ, ať víme, s kým máme tu čest.',
    fields: [
      { id: 'jmeno', label: 'Jméno a příjmení', type: 'text', required: true, placeholder: 'Jan Novák' },
      { id: 'narozeni', label: 'Datum narození', type: 'date', placeholder: 'RRRR-MM-DD' },
      { id: 'pohlavi', label: 'Pohlaví', type: 'choice', options: ['Muž', 'Žena', 'Jiné'] },
      { id: 'vyska', label: 'Výška', type: 'number', unit: 'cm', placeholder: '180' },
      { id: 'hmotnost', label: 'Hmotnost', type: 'number', unit: 'kg', placeholder: '80' },
      { id: 'lateralita', label: 'Lateralita', hint: 'Která ruka a noha je ti dominantní?', type: 'choice', options: ['Pravák', 'Levák', 'Obouruký'] },
      { id: 'email', label: 'E-mail', hint: 'Kdyby bylo potřeba se ti ozvat.', type: 'email', optional: true, placeholder: 'jmeno@email.cz' },
    ],
  },
  {
    title: 'Osobní anamnéza',
    lead: 'Čím přesnější odpovědi, tím bezpečnější a lépe šitý trénink.',
    fields: [
      { id: 'historie_zraneni', label: 'Historie zranění', type: 'area', none: true },
      { id: 'historie_operaci', label: 'Historie operací (porod – císařský řez?)', type: 'area', none: true },
      { id: 'aktualni_zraneni', label: 'Aktuální zranění', type: 'area', none: true },
      { id: 'aktualni_nemoci', label: 'Aktuální nemoci/onemocnění', type: 'area', none: true },
      { id: 'leky_zdravi', label: 'Léky, srdce, tlak, páteř, klouby…', type: 'area', none: true },
    ],
  },
  {
    title: 'Pohyb a životní styl',
    lead: 'Jak ses hýbal doteď a jak vypadá tvoje regenerace.',
    fields: [
      { id: 'zkusenosti', label: 'Zkušenosti s pohybovou aktivitou či se silově-kondičním tréninkem', type: 'area' },
      { id: 'cviceni_ted', label: 'Cvičíš stále? Pokud ano, jak často? Pokud ne, proč jsi přestal a kdy naposledy cvičil?', type: 'area' },
      { id: 'strava', label: 'Stravování – kolik jídel denně? Dieta?', type: 'area' },
      { id: 'spanek', label: 'Regenerace a spánek – kvalita? Kolik hodin?', type: 'area' },
    ],
  },
  {
    title: 'Tvoje úroveň',
    lead: 'Podle toho ti aplikace hned sestaví doporučený trénink.',
    fields: [
      { id: 'cil', label: 'Hlavní cíl', type: 'choice', options: ['Síla', 'Hubnutí', 'Kondice', 'Zdravá záda', 'Výkon ve sportu'], required: true },
      { id: 'tydne', label: 'Kolikrát týdně chceš cvičit?', type: 'choice', options: ['2×', '3×', '4×', '5× a víc'], required: true },
      { id: 'shyby', label: 'Kolik dáš shybů v kuse?', type: 'choice', options: ['0', '1–4', '5–10', 'víc než 10'], required: true },
      { id: 'kliky', label: 'Kolik dáš kliků v kuse?', type: 'choice', options: ['0–5', '6–15', '16–30', 'víc než 30'], required: true },
    ],
  },
  {
    title: 'Den a cíle',
    lead: 'Poslední krok: tvůj běžný den a to, kam chceš dojít.',
    fields: [
      { id: 'bezny_den', label: 'Běžný den – rutiny?', type: 'area' },
      { id: 'navyky', label: 'Kouření, alkohol a jiné návykové látky', type: 'area' },
      { id: 'cile', label: 'Cíle – krátkodobé/dlouhodobé', type: 'area' },
      {
        id: 'souhlas',
        type: 'consent',
        label: 'Souhlas',
        required: true,
        text: 'Souhlasím se zpracováním uvedených údajů, včetně údajů o zdraví, za účelem přípravy tréninku v AFA. Údaje uvidím jen já a trenéři AFA.',
      },
    ],
  },
];

export type Answers = Record<string, string>;

export type PlanItem = { exercise: string; dose: string };
export type Session = { name: string; items: PlanItem[] };
export type Recommendation = {
  level: 'začátečník' | 'pokročilý' | 'expert';
  perWeek: number;
  focus: string;
  sessions: Session[];
  cautions: string[];
};

const hasValue = (v: string | undefined) => !!v && v.trim() !== '' && v !== NONE;

export function recommend(a: Answers): Recommendation {
  const pull = ['0', '1–4', '5–10', 'víc než 10'].indexOf(a.shyby ?? '0');
  const push = ['0–5', '6–15', '16–30', 'víc než 30'].indexOf(a.kliky ?? '0–5');
  const score = Math.max(0, pull) + Math.max(0, push);
  const level = score <= 1 ? 'začátečník' : score <= 4 ? 'pokročilý' : 'expert';
  const perWeek = { '2×': 2, '3×': 3, '4×': 4, '5× a víc': 5 }[a.tydne ?? '3×'] ?? 3;
  const goal = a.cil ?? 'Kondice';

  // Tahy podle toho, kolik dá shybů.
  const pullEx = pull <= 0 ? 'australian' : pull === 1 ? 'chinup' : 'pullup';
  const pushEx = push <= 0 ? 'pushup' : push >= 2 ? 'dip' : 'pushup';
  const sets = level === 'začátečník' ? 3 : level === 'pokročilý' ? 4 : 5;
  const reps = (base: number) => `${sets} × ${level === 'začátečník' ? base : level === 'pokročilý' ? base + 3 : base + 6}`;
  const pullDose = pull <= 0 ? `${sets} × 8` : pull === 1 ? `${sets} × 3 + negativy` : pull === 2 ? `${sets} × 5–7` : `${sets} × 8–12`;

  const strength: Session = {
    name: 'Síla horní poloviny',
    items: [
      { exercise: pullEx, dose: pullDose },
      { exercise: pushEx, dose: pushEx === 'dip' ? `${sets} × 6–10` : reps(6) },
      { exercise: 'legRaise', dose: level === 'začátečník' ? '3 × 8 (pokrčená kolena)' : reps(6) },
      { exercise: 'hang', dose: '3 × 30 s' },
    ],
  };
  const legs: Session = {
    name: 'Nohy a střed těla',
    items: [
      { exercise: 'squat', dose: reps(12) },
      { exercise: 'stepUp', dose: `${sets} × 10 na každou nohu` },
      { exercise: 'plank', dose: level === 'začátečník' ? '3 × 30 s' : '3 × 60 s' },
      { exercise: 'backExtension', dose: '3 × 12' },
    ],
  };
  const conditioning: Session = {
    name: 'Kondiční okruh',
    items: [
      { exercise: 'burpee', dose: '40 s práce / 20 s pauza' },
      { exercise: 'australian', dose: '40 s / 20 s' },
      { exercise: 'squat', dose: '40 s / 20 s' },
      { exercise: 'pushup', dose: '40 s / 20 s' },
      { exercise: 'monkey', dose: `${sets} okruhy, mezi okruhy 2 min` },
    ],
  };
  const back: Session = {
    name: 'Zdravá záda',
    items: [
      { exercise: 'hang', dose: '4 × 20–30 s' },
      { exercise: 'backExtension', dose: '3 × 10 pomalu' },
      { exercise: 'plank', dose: '3 × 30 s' },
      { exercise: 'australian', dose: '3 × 10' },
      { exercise: 'balance', dose: '3 přechody kladiny' },
    ],
  };

  const byGoal: Record<string, Session[]> = {
    Síla: [strength, legs],
    Hubnutí: [conditioning, strength, legs],
    Kondice: [conditioning, strength],
    'Zdravá záda': [back, legs],
    'Výkon ve sportu': [strength, conditioning, legs],
  };
  const focus: Record<string, string> = {
    Síla: 'Méně opakování, delší pauzy (2–3 min) a postupné přidávání.',
    Hubnutí: 'Krátké pauzy a okruhy, ať tep zůstává vysoko. K tomu chůze a strava.',
    Kondice: 'Střídání silových a kondičních tréninků, pauzy kolem 60 s.',
    'Zdravá záda': 'Klidné tempo, čistá technika a protažení páteře ve visu.',
    'Výkon ve sportu': 'Síla, výbušnost a kondice. Plán sladíme s tvými zápasy.',
  };

  const cautions: string[] = [];
  if (hasValue(a.aktualni_zraneni)) cautions.push('Máš aktuální zranění: cviky, které ho zatěžují, vynech a probereme je s trenérem.');
  if (hasValue(a.aktualni_nemoci)) cautions.push('Při nemoci necvič naplno. Vrať se postupně, až budeš zdravý.');
  if (hasValue(a.leky_zdravi)) cautions.push('Uvedl jsi zdravotní omezení (srdce, tlak, klouby…). Před náročnějším tréninkem se poraď s lékařem nebo trenérem.');
  if (hasValue(a.historie_operaci)) cautions.push('Po operaci začni zlehka a hlídej si oblast zákroku.');

  const sessions = byGoal[goal] ?? byGoal.Kondice;
  // Zajistí, že všechny cviky v plánu existují.
  for (const s of sessions) s.items = s.items.filter((i) => EXERCISES[i.exercise]);
  return { level, perWeek, focus: focus[goal] ?? focus.Kondice, sessions, cautions };
}

/** Rozvržení tréninků do týdne. */
export function weekPlan(rec: Recommendation): { day: string; session: string }[] {
  const days = ['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne'];
  const slots: Record<number, number[]> = { 2: [1, 4], 3: [0, 2, 4], 4: [0, 1, 3, 5], 5: [0, 1, 2, 4, 5] };
  return (slots[rec.perWeek] ?? slots[3]).map((d, i) => ({
    day: days[d],
    session: rec.sessions[i % rec.sessions.length].name,
  }));
}
