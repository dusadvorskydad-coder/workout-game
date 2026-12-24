export type PickLocationProps = {
  initial: { lat: number; lon: number };
  /** Zavolá se po každém posunu mapy se souřadnicemi zaměřovače. */
  onChange: (c: { lat: number; lon: number }) => void;
  height: number;
  /** Jednorázový přesun mapy (např. na moji polohu). */
  flyTo?: { lat: number; lon: number; key: number } | null;
};
