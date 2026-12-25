import type { Avatar, Coords, Spot } from '../types';

export type GameMapProps = {
  spots: Spot[];
  /** Kam se má mapa na začátku podívat, když poloha ještě není známá. */
  initialCenter: { lat: number; lon: number };
  position: Coords | null;
  heading: number | null;
  avatar: Avatar;
  /** Mapa sleduje hráče (a otáčí se podle kompasu). */
  follow: boolean;
  onFollowChange: (follow: boolean) => void;
  selectedId: string | null;
  visitedIds: Set<string>;
  onSelect: (spotId: string | null) => void;
  /** Jednorázový požadavek na posun mapy, např. po výběru hřiště v seznamu. */
  flyTo: { lat: number; lon: number; key: number } | null;
  /** Uběhnutá trasa [lon, lat]. */
  track?: [number, number][];
  /** Plánovaný okruh [lon, lat]. */
  routeLine?: [number, number][];
  /** Nenápadně načrtnutá trasa k nejbližšímu hřišti. */
  hintLine?: [number, number][];
  /** Poloměr okruhu kolem hráče v metrech (vykreslí kružnici). */
  rangeM?: number;
  /** Živý režim: mapa stojí na hráči, nejde posouvat ani zoomovat, jen otáčet tažením. */
  locked?: boolean;
  /** Natočení mapy (stupně od severu), když se změní. */
  onBearingChange?: (bearing: number) => void;
};
