// Cviky podle vybavení hřiště. Klíče vybavení odpovídají značce
// fitness_station v OpenStreetMap.

export type Level = 'začátečník' | 'pokročilý' | 'expert';

export type Exercise = {
  id: string;
  name: string;
  level: Level;
  /** Doporučené dávkování, např. "3 × 8". */
  dose: string;
  muscles: string;
  steps: string[];
  mistakes: string[];
  /** Lehčí varianta pro začátečníky. */
  easier?: string;
};

export const EXERCISES: Record<string, Exercise> = {
  pullup: {
    id: 'pullup',
    name: 'Shyb nadhmatem',
    level: 'pokročilý',
    dose: '3 × max',
    muscles: 'záda, bicepsy',
    steps: [
      'Chyť hrazdu nadhmatem o něco šířeji než na šířku ramen.',
      'Zpevni břicho a stáhni lopatky dolů a k sobě.',
      'Přitáhni se, dokud brada není nad hrazdou.',
      'Kontrolovaně se spusť zpět do propnutých paží.',
    ],
    mistakes: ['Kopání nohama a houpání.', 'Poloviční rozsah bez propnutí paží.'],
    easier: 'Negativní shyb: vyskoč nahoru a 3–5 s se pomalu spouštěj.',
  },
  chinup: {
    id: 'chinup',
    name: 'Shyb podhmatem',
    level: 'začátečník',
    dose: '3 × 5–8',
    muscles: 'bicepsy, záda',
    steps: [
      'Chyť hrazdu podhmatem na šířku ramen.',
      'Přitáhni se bradou nad hrazdu, lokty veď podél těla.',
      'Pomalu se spusť do propnutých paží.',
    ],
    mistakes: ['Zaklánění hlavy, aby brada přelezla hrazdu.'],
    easier: 'S nohama opřenýma o lavičku nebo s gumou.',
  },
  hang: {
    id: 'hang',
    name: 'Vis',
    level: 'začátečník',
    dose: '3 × 20–40 s',
    muscles: 'předloktí, ramena',
    steps: [
      'Chyť hrazdu nadhmatem na šířku ramen, palec kolem hrazdy.',
      'Lehce stáhni lopatky, ať nevisíš jen na šlachách.',
      'Dýchej klidně a nehoupej se.',
    ],
    mistakes: ['Zadržování dechu.', 'Úplně povolená ramena.'],
  },
  legRaise: {
    id: 'legRaise',
    name: 'Zvedání nohou ve visu',
    level: 'pokročilý',
    dose: '3 × 8–12',
    muscles: 'břicho, flexory kyčlí',
    steps: [
      'Visíš na hrazdě s napnutým tělem.',
      'Zvedni nohy k hrazdě (nebo pokrčená kolena k hrudi).',
      'Pomalu je spusť, bez houpání.',
    ],
    mistakes: ['Švihání nohama.', 'Prohnutá bedra dole.'],
    easier: 'Přitahování pokrčených kolen k hrudi.',
  },
  australian: {
    id: 'australian',
    name: 'Australský shyb',
    level: 'začátečník',
    dose: '3 × 10',
    muscles: 'záda, bicepsy',
    steps: [
      'Lehni si pod nízkou hrazdu, chyť ji na šířku ramen.',
      'Tělo drž rovně od pat po hlavu.',
      'Přitáhni hrudník k hrazdě a pomalu se spusť.',
    ],
    mistakes: ['Prověšené boky.'],
    easier: 'Pokrčené nohy nebo vyšší hrazda.',
  },
  dip: {
    id: 'dip',
    name: 'Dip na bradlech',
    level: 'pokročilý',
    dose: '3 × max',
    muscles: 'tricepsy, hrudník, ramena',
    steps: [
      'Vzepři se na bradlech s propnutými pažemi.',
      'Mírně se předkloň a pokrč kolena.',
      'Spouštěj se, dokud ramena nejsou pod úrovní loktů.',
      'Vytlač se zpět nahoru.',
    ],
    mistakes: ['Ramena vytažená k uším.', 'Příliš malý rozsah pohybu.'],
    easier: 'Výdrž ve vzporu 3 × 20 s, nebo dipy s nohama na zemi.',
  },
  lsit: {
    id: 'lsit',
    name: 'L-sed ve vzporu',
    level: 'expert',
    dose: '5 × 10 s',
    muscles: 'břicho, tricepsy',
    steps: [
      'Vzepři se na bradlech s propnutými pažemi.',
      'Zvedni napnuté nohy do vodorovné polohy.',
      'Drž, ramena tlač dolů od uší.',
    ],
    mistakes: ['Pokrčené lokty.', 'Nohy pod vodorovnou.'],
    easier: 'Pokrčená kolena (tuck sed).',
  },
  pushup: {
    id: 'pushup',
    name: 'Klik',
    level: 'začátečník',
    dose: '3 × 10–20',
    muscles: 'hrudník, tricepsy',
    steps: [
      'Dlaně polož pod ramena, nohy u sebe.',
      'Zpevni břicho a hýždě, tělo tvoří rovnou linii.',
      'Spouštěj se s lokty zhruba 45° od těla.',
      'Vytlač se zpět do propnutých paží.',
    ],
    mistakes: ['Prohnutá bedra.', 'Lokty vytočené do stran.'],
    easier: 'Kliky s rukama na lavičce nebo bradlech.',
  },
  situp: {
    id: 'situp',
    name: 'Sed-leh',
    level: 'začátečník',
    dose: '3 × 15',
    muscles: 'břicho',
    steps: [
      'Zaklesni nohy pod válec lavice, kolena pokrčená.',
      'Ruce zkřiž na hrudi.',
      'Zvedni trup ke kolenům a pomalu se vrať.',
    ],
    mistakes: ['Tahání za hlavu rukama.', 'Švihání trupem.'],
  },
  backExtension: {
    id: 'backExtension',
    name: 'Záklony na lavici',
    level: 'začátečník',
    dose: '3 × 12',
    muscles: 'spodní záda, hýždě',
    steps: [
      'Lehni si na lavici břichem, nohy zaklesni.',
      'Spusť trup dolů a zvedni ho do roviny s nohama.',
    ],
    mistakes: ['Přehnaný záklon nad rovinu.'],
  },
  monkey: {
    id: 'monkey',
    name: 'Ručkování',
    level: 'pokročilý',
    dose: '3 × celá délka',
    muscles: 'předloktí, záda, ramena',
    steps: [
      'Chyť první příčku, nohy volně.',
      'Přehmatávej střídavě dopředu, tělo se jen mírně houpe.',
      'Dojdi až na konec bez seskoku.',
    ],
    mistakes: ['Velké houpání do stran.'],
    easier: 'Jen vis na první příčce a přehmaty na místě.',
  },
  wallBarsRaise: {
    id: 'wallBarsRaise',
    name: 'Zvedání nohou na žebřinách',
    level: 'začátečník',
    dose: '3 × 10',
    muscles: 'břicho',
    steps: [
      'Zády k žebřinám se chyť nejvyšší příčky.',
      'Zvedni pokrčená kolena k hrudi, pomalu spusť.',
    ],
    mistakes: ['Švihání.'],
  },
  rowRings: {
    id: 'rowRings',
    name: 'Přítahy v kruzích',
    level: 'začátečník',
    dose: '3 × 10',
    muscles: 'záda, bicepsy',
    steps: [
      'Chyť kruhy, zakloň se s rovným tělem.',
      'Přitáhni hrudník mezi kruhy, lokty u těla.',
      'Pomalu se vrať.',
    ],
    mistakes: ['Prověšené boky.'],
  },
  stepUp: {
    id: 'stepUp',
    name: 'Výstupy na schod',
    level: 'začátečník',
    dose: '3 × 12 na nohu',
    muscles: 'stehna, hýždě',
    steps: [
      'Postav jednu nohu celou na schod nebo lavici.',
      'Vystup nahoru silou přední nohy, druhou jen přisuň.',
      'Pomalu sestup a vystřídej nohy.',
    ],
    mistakes: ['Odraz ze spodní nohy.'],
  },
  balance: {
    id: 'balance',
    name: 'Chůze po kladině',
    level: 'začátečník',
    dose: '3 × tam a zpět',
    muscles: 'rovnováha, střed těla',
    steps: ['Jdi pomalu po kladině, pohled před sebe, ruce do stran.'],
    mistakes: ['Dívání se pod nohy.'],
  },
  squat: {
    id: 'squat',
    name: 'Dřep',
    level: 'začátečník',
    dose: '3 × 20',
    muscles: 'stehna, hýždě',
    steps: [
      'Nohy na šířku ramen, špičky mírně ven.',
      'Sedni si dozadu, dokud stehna nejsou vodorovně.',
      'Kolena veď nad špičkami, paty nech na zemi.',
    ],
    mistakes: ['Kolena padají dovnitř.', 'Odlepené paty.'],
  },
  plank: {
    id: 'plank',
    name: 'Prkno',
    level: 'začátečník',
    dose: '3 × 30–60 s',
    muscles: 'břicho, střed těla',
    steps: ['Opři se o předloktí a špičky.', 'Tělo drž v rovině, zpevni břicho a hýždě.'],
    mistakes: ['Boky nahoře nebo prověšené.'],
  },
  burpee: {
    id: 'burpee',
    name: 'Angličák',
    level: 'pokročilý',
    dose: '3 × 10',
    muscles: 'celé tělo',
    steps: [
      'Z postoje se dřepni a dlaně polož na zem.',
      'Vyskoč nohama dozadu do kliku.',
      'Vrať nohy k rukám a vyskoč nahoru.',
    ],
    mistakes: ['Prohnutá záda v kliku.'],
  },
};

type EquipmentInfo = { label: string; icon: string; exercises: string[] };

/** Ikony jsou z MaterialCommunityIcons (@expo/vector-icons). */
export const EQUIPMENT: Record<string, EquipmentInfo> = {
  horizontal_bar: { label: 'Hrazda', icon: 'minus-thick', exercises: ['pullup', 'chinup', 'hang', 'legRaise', 'australian'] },
  parallel_bars: { label: 'Bradla', icon: 'equal', exercises: ['dip', 'lsit', 'pushup'] },
  'push-up': { label: 'Madla na kliky', icon: 'arm-flex', exercises: ['pushup'] },
  'sit-up': { label: 'Lavice na sedy-lehy', icon: 'seat-recline-extra', exercises: ['situp', 'backExtension'] },
  hyperextension: { label: 'Lavice na záklony', icon: 'seat-recline-extra', exercises: ['backExtension'] },
  monkey_bars: { label: 'Ručkovací žebřík', icon: 'ladder', exercises: ['monkey', 'hang'] },
  horizontal_ladder: { label: 'Vodorovný žebřík', icon: 'ladder', exercises: ['monkey', 'hang'] },
  inclined_ladder: { label: 'Šikmý žebřík', icon: 'stairs', exercises: ['monkey'] },
  inclined_bar: { label: 'Šikmá hrazda', icon: 'slash-forward', exercises: ['australian', 'pullup'] },
  wall_bars: { label: 'Žebřiny', icon: 'view-sequential', exercises: ['wallBarsRaise', 'hang'] },
  rings: { label: 'Kruhy', icon: 'circle-double', exercises: ['rowRings', 'dip'] },
  stairs: { label: 'Schody', icon: 'stairs-up', exercises: ['stepUp'] },
  box: { label: 'Bedna', icon: 'cube-outline', exercises: ['stepUp'] },
  balance_beam: { label: 'Kladina', icon: 'minus', exercises: ['balance'] },
  beam_jump: { label: 'Kladina', icon: 'minus', exercises: ['balance'] },
};

/** Cviky bez nářadí, které jdou vždycky. */
export const BODYWEIGHT = ['squat', 'pushup', 'plank', 'burpee'];

export function equipmentInfo(key: string): EquipmentInfo {
  return EQUIPMENT[key] ?? { label: key.replace(/[_-]/g, ' '), icon: 'dumbbell', exercises: [] };
}
