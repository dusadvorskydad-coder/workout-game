export type Amenities = {
  /** Vzdálenost nejbližší pitné vody v metrech, null = v okolí není známá. */
  waterM: number | null;
  benches: number;
  shelter: boolean;
  toilets: boolean;
  lit: boolean;
};

export type Spot = {
  id: string;
  name: string;
  city: string | null;
  district: string | null;
  lat: number;
  lon: number;
  /** Vzdálenost nejvzdálenějšího prvku od středu hřiště v metrech. */
  radiusM: number;
  stationCount: number;
  /** Klíče vybavení podle OSM značky fitness_station. */
  equipment: string[];
  amenities: Amenities;
  /** Hřiště přidal hráč (není v OpenStreetMap). */
  addedByUser?: boolean;
  /** Krátký popis místa (park, u řeky, ulice…). */
  locality?: string | null;
  /** Původní název, když hráči hřiště přejmenovali. */
  originalName?: string;
};

export type Challenge = {
  id: string;
  name: string;
  /** reps = počet opakování, time = čas ze stopek */
  kind: 'reps' | 'time';
  /** Co je lepší výsledek. */
  better: 'higher' | 'lower';
  summary: string;
  rules: string[];
  /** Cviky, ke kterým se u výzvy ukáže návod. */
  exercises: string[];
  /** Vybavení, které výzva potřebuje (stačí jedno z nich). Prázdné = jde všude. */
  needs: string[];
};

export type Result = {
  id: string;
  spotId: string;
  challengeId: string;
  userId: string | null;
  nickname: string;
  /** Opakování, nebo čas v milisekundách. */
  value: number;
  /** ISO datum. */
  at: string;
  /** Výsledek byl uložen přímo na hřišti (podle GPS). */
  verified: boolean;
};

export type CheckIn = { spotId: string; day: string; at: string };
export type Rating = { spotId: string; stars: number };
export type Photo = { id: string; spotId: string; url: string; userId: string; at: string };

export type Coords = { lat: number; lon: number; accuracyM: number | null };

export type Avatar = {
  skin: number;
  hair: number;
  hairColor: number;
  shirt: number;
  extra: number;
  /** Obrázek avatara (snímek 3D postavy z fotky), když ho hráč používá. */
  photo?: string | null;
};

export type Profile = {
  id: string;
  nickname: string;
  avatar: Avatar;
  email: string | null;
  premiumUntil: string | null;
  isCoach: boolean;
};

/** Moje aktivita, ze které se počítají body, levely a odznaky. */
export type Activity = {
  checkins: CheckIn[];
  results: Result[];
  ratings: Rating[];
  photos: Photo[];
  runs: Run[];
  /** Kolikrát jsem v některé sezóně skončil první v žebříčku. */
  seasonWins: number;
};

export type Run = {
  id: string;
  /** Začátek běhu (ISO). */
  at: string;
  durationS: number;
  distanceM: number;
  /** Okruh mezi hřišti, pokud se běžel. */
  routeId: string | null;
  /** Zjednodušená trasa [lon, lat]. */
  path: [number, number][];
};

export type Video = {
  id: string;
  spotId: string;
  /** Video jako důkaz výsledku ve výzvě (jinak jen ukázka na hřišti). */
  challengeId: string | null;
  resultId: string | null;
  url: string;
  userId: string;
  nickname: string;
  caption: string;
  durationS: number | null;
  at: string;
};
