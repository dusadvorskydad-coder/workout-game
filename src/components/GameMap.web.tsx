// Herní mapa pro web (MapLibre GL). Verze pro Android a iOS je v GameMap.tsx.
import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import maplibregl, { type GeoJSONSource, type Map as MLMap } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { avatarDataUri } from '../lib/avatar';
import { colors, alpha } from '../theme';
import type { GameMapProps } from './GameMap.types';
import { gameStyle } from './mapStyle';

const FOLLOW_ZOOM = 16.5;
const FOLLOW_PITCH = 55;
/** Pevné přiblížení v živém režimu: vidíš okolí zhruba na pár set metrů. */
const LOCK_ZOOM = 16.6;
/** Rozsah přiblížení v živém režimu (jako v Pokémon Go: trochu blíž a trochu dál). */
const LOCK_MIN = 15;
const LOCK_MAX = 18.3;
/** Největší sklon zblízka: je vidět až k obzoru. */
const LOCK_PITCH = 76;
/** Sklon v živém režimu určuje přiblížení: zblízka se hráč dívá před sebe, z dálky shora pod sebe. */
const pitchFor = (zoom: number) => {
  const t = Math.min(1, Math.max(0, (zoom - LOCK_MIN) / (LOCK_MAX - LOCK_MIN)));
  return LOCK_PITCH * Math.sin((t * Math.PI) / 2);
};

const CSS = `
.gm-player{position:relative;width:64px;height:64px;pointer-events:none}
.gm-cone{position:absolute;left:50%;top:50%;width:0;height:0;transform-origin:0 0;transition:transform .25s linear}
.gm-cone::before{content:"";position:absolute;left:-40px;top:-92px;width:80px;height:92px;
  background:radial-gradient(ellipse at 50% 100%,${alpha(colors.accent, 0.55)},${alpha(colors.accent, 0)} 70%);
  clip-path:polygon(50% 100%,0 0,100% 0)}
.gm-pulse{position:absolute;left:50%;top:50%;width:84px;height:84px;margin:-42px 0 0 -42px;border-radius:50%;
  background:${alpha(colors.accent, 0.28)};animation:gm-pulse 2.2s ease-out infinite}
@keyframes gm-pulse{0%{transform:scale(.4);opacity:.9}100%{transform:scale(1.4);opacity:0}}
.gm-avatar{position:absolute;left:8px;top:2px;width:48px;height:48px;border-radius:50%;
  filter:drop-shadow(0 4px 6px rgba(0,0,0,.45))}
.gm-shadow{position:absolute;left:20px;top:52px;width:24px;height:8px;border-radius:50%;background:rgba(0,0,0,.25)}
.maplibregl-ctrl-attrib{font-size:10px}
`;

function ensureCss() {
  if (document.getElementById('gm-css')) return;
  const el = document.createElement('style');
  el.id = 'gm-css';
  el.textContent = CSS;
  document.head.appendChild(el);
}

function toGeoJSON(props: Pick<GameMapProps, 'spots' | 'visitedIds' | 'selectedId'>) {
  return {
    type: 'FeatureCollection' as const,
    features: props.spots.map((s) => ({
      type: 'Feature' as const,
      id: undefined,
      geometry: { type: 'Point' as const, coordinates: [s.lon, s.lat] },
      properties: {
        id: s.id,
        name: s.name,
        visited: props.visitedIds.has(s.id) ? 1 : 0,
        selected: s.id === props.selectedId ? 1 : 0,
        big: s.stationCount >= 5 ? 1 : 0,
      },
    })),
  };
}

function rangeCircle(center: { lat: number; lon: number } | null, radiusM?: number) {
  const coords: [number, number][] = [];
  if (center && radiusM) {
    const dLat = radiusM / 111320;
    const dLon = radiusM / (111320 * Math.cos((center.lat * Math.PI) / 180));
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      coords.push([center.lon + dLon * Math.cos(a), center.lat + dLat * Math.sin(a)]);
    }
  }
  return { type: 'Feature' as const, properties: {}, geometry: { type: 'Polygon' as const, coordinates: coords.length ? [coords] : [] } };
}

export default function GameMap(props: GameMapProps) {
  const container = useRef<any>(null);
  const mapRef = useRef<MLMap | null>(null);
  const playerRef = useRef<{ marker: maplibregl.Marker; cone: HTMLDivElement; img: HTMLImageElement } | null>(null);
  const latest = useRef(props);
  latest.current = props;
  const ready = useRef(false);

  // Vytvoření mapy.
  useEffect(() => {
    ensureCss();
    const el = container.current as unknown as HTMLDivElement;
    const p = latest.current;
    const map = new maplibregl.Map({
      container: el,
      style: gameStyle,
      center: [p.initialCenter.lon, p.initialCenter.lat],
      zoom: p.locked ? LOCK_ZOOM : p.position ? FOLLOW_ZOOM : 12,
      pitch: p.locked ? pitchFor(LOCK_ZOOM) : p.position ? FOLLOW_PITCH : 0,
      ...(p.locked ? { minZoom: LOCK_MIN, maxZoom: LOCK_MAX, transformCameraUpdate: ({ zoom }) => ({ pitch: pitchFor(zoom) }) } : {}),
      maxPitch: p.locked ? LOCK_PITCH : 70,
      attributionControl: false,
      fadeDuration: 0,
    });
    map.addControl(
      new maplibregl.AttributionControl({
        compact: true,
        customAttribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a> · <a href="https://openfreemap.org" target="_blank">OpenFreeMap</a>',
      }),
      'bottom-left',
    );
    mapRef.current = map;
    // Autoři mapy: po chvíli se sbalí do „i“, ťuknutím se zase ukážou.
    const foldCredit = setTimeout(() => {
      const box = el.querySelector('.maplibregl-ctrl-attrib');
      box?.classList.remove('maplibregl-compact-show');
      box?.removeAttribute('open');
    }, 6000);

    // Posun mapy rukou vypne sledování hráče.
    const stopFollow = (e: { originalEvent?: unknown }) => {
      if (e.originalEvent && latest.current.follow) latest.current.onFollowChange(false);
    };
    map.on('rotate', () => latest.current.onBearingChange?.(map.getBearing()));
    if (p.locked) {
      // Živý režim: žádné posouvání. Kroužení prstem kolem postavičky otáčí mapou.
      // Mapa stojí na hráči: posun vypnutý, zoom a otáčení dvěma prsty kolem středu.
      map.dragPan.disable();
      map.scrollZoom.enable({ around: 'center' });
      map.touchZoomRotate.enable({ around: 'center' });
      map.touchZoomRotate.enableRotation();
      map.boxZoom.disable();
      map.doubleClickZoom.disable();
      map.keyboard.disable();
      map.touchPitch.disable();
      map.dragRotate.disable();
      // Úhel prstu kolem postavičky. Svislý směr se narovnává podle sklonu mapy, aby mapa držela pod prstem.
      const fingerAngle = (e: PointerEvent): number | null => {
        const box = canvas.getBoundingClientRect();
        const c = map.project(map.getCenter());
        const dx = e.clientX - box.left - c.x;
        const dy = e.clientY - box.top - c.y;
        if (Math.hypot(dx, dy) < 24) return null; // přímo na postavičce by úhel skákal
        return (Math.atan2(dy / Math.cos((map.getPitch() * Math.PI) / 180), dx) * 180) / Math.PI;
      };
      let lastAngle: number | null = null;
      let dragging = false;
      const down = new Set<number>();
      const canvas = map.getCanvasContainer();
      canvas.style.touchAction = 'none';
      canvas.addEventListener('pointerdown', (e) => {
        down.add(e.pointerId);
        dragging = down.size === 1;
        lastAngle = dragging ? fingerAngle(e) : null;
      });
      window.addEventListener('pointercancel', (e) => {
        down.delete(e.pointerId);
        dragging = false;
      });
      window.addEventListener('pointermove', (e) => {
        if (!dragging || down.size !== 1) return;
        const angle = fingerAngle(e);
        if (angle != null && lastAngle != null && latest.current.heading == null) {
          const turn = ((angle - lastAngle + 540) % 360) - 180;
          map.setBearing(map.getBearing() - turn);
        }
        lastAngle = angle;
      });
      window.addEventListener('pointerup', (e) => {
        down.delete(e.pointerId);
        dragging = false;
      });
    } else {
      map.on('dragstart', stopFollow);
      map.on('rotatestart', stopFollow);
    }

    map.on('load', () => {
      // Obloha a opar u obzoru, když se hráč dívá před sebe.
      map.setSky({ 'sky-color': '#a9cfe6', 'horizon-color': '#e4eee6', 'fog-color': '#e4eee6', 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.75 });
      const line = (coords: [number, number][] = []) => ({ type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: coords } });
      map.addSource('range', { type: 'geojson', data: rangeCircle(latest.current.position, latest.current.rangeM) });
      map.addLayer({ id: 'range-fill', type: 'fill', source: 'range', paint: { 'fill-color': colors.accent, 'fill-opacity': 0.05 } });
      map.addLayer({ id: 'range-line', type: 'line', source: 'range', paint: { 'line-color': colors.accent, 'line-opacity': 0.55, 'line-width': 2, 'line-dasharray': [2, 2] } });
      map.addSource('route', { type: 'geojson', data: line(latest.current.routeLine) });
      map.addSource('track', { type: 'geojson', data: line(latest.current.track) });
      map.addSource('hint', { type: 'geojson', data: line(latest.current.hintLine) });
      map.addLayer({ id: 'hint', type: 'line', source: 'hint', layout: { 'line-join': 'round' }, paint: { 'line-color': colors.accent, 'line-width': 3, 'line-opacity': 0.75, 'line-dasharray': [2, 1.5] } });
      map.addLayer({
        id: 'route-casing',
        type: 'line',
        source: 'route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#0b1110', 'line-width': 10, 'line-opacity': 0.55 },
      });
      map.addLayer({
        id: 'route',
        type: 'line',
        source: 'route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': colors.accent, 'line-width': 6 },
      });
      map.addLayer({
        id: 'track-casing',
        type: 'line',
        source: 'track',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#14301a', 'line-width': 9 },
      });
      map.addLayer({
        id: 'track',
        type: 'line',
        source: 'track',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#ff6b2e', 'line-width': 5 },
      });
      map.addSource('spots', {
        type: 'geojson',
        data: toGeoJSON(latest.current),
        cluster: true,
        clusterRadius: 46,
        clusterMaxZoom: 12,
      });
      map.addLayer({
        id: 'cluster',
        type: 'circle',
        source: 'spots',
        filter: ['has', 'point_count'],
        paint: {
          'circle-color': colors.bg,
          'circle-stroke-color': colors.accent,
          'circle-stroke-width': 3,
          'circle-radius': ['step', ['get', 'point_count'], 16, 10, 20, 50, 26, 200, 32],
          'circle-opacity': 0.92,
        },
      });
      map.addLayer({
        id: 'cluster-count',
        type: 'symbol',
        source: 'spots',
        filter: ['has', 'point_count'],
        layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Bold'], 'text-size': 13 },
        paint: { 'text-color': colors.accent },
      });
      map.addLayer({
        id: 'spot-glow',
        type: 'circle',
        source: 'spots',
        filter: ['!', ['has', 'point_count']],
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 8, 16, 22],
          'circle-color': ['case', ['==', ['get', 'visited'], 1], colors.gold, colors.accent],
          'circle-opacity': ['case', ['==', ['get', 'selected'], 1], 0.55, 0.25],
          'circle-blur': 0.4,
          'circle-pitch-alignment': 'map',
        },
      });
      map.addLayer({
        id: 'spot',
        type: 'circle',
        source: 'spots',
        filter: ['!', ['has', 'point_count']],
        paint: {
          // Zoom musí být na nejvyšší úrovni výrazu, velikost bodu se proto počítá uvnitř.
          'circle-radius': [
            'interpolate',
            ['linear'],
            ['zoom'],
            10,
            ['case', ['==', ['get', 'selected'], 1], 7, 5],
            16,
            ['case', ['==', ['get', 'selected'], 1], ['case', ['==', ['get', 'big'], 1], 16, 13.5], ['case', ['==', ['get', 'big'], 1], 12, 10]],
          ],
          'circle-color': colors.bg,
          'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 10, 2, 16, 4],
          'circle-stroke-color': ['case', ['==', ['get', 'visited'], 1], colors.gold, colors.accent],
        },
      });
      map.addLayer({
        id: 'spot-core',
        type: 'circle',
        source: 'spots',
        filter: ['!', ['has', 'point_count']],
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 1.5, 16, 4],
          'circle-color': ['case', ['==', ['get', 'visited'], 1], colors.gold, colors.accent],
        },
      });

      // Název přímo u hřiště na mapě.
      map.addLayer({
        id: 'spot-name',
        type: 'symbol',
        source: 'spots',
        minzoom: 14,
        filter: ['!', ['has', 'point_count']],
        layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Bold'], 'text-size': 13, 'text-anchor': 'top', 'text-offset': [0, 1.4], 'text-max-width': 9 },
        paint: { 'text-color': colors.text, 'text-halo-color': colors.bg, 'text-halo-width': 2 },
      });

      map.on('click', 'cluster', async (e) => {
        const f = e.features?.[0];
        if (!f) return;
        const src = map.getSource('spots') as GeoJSONSource;
        const zoom = await src.getClusterExpansionZoom(f.properties.cluster_id);
        latest.current.onFollowChange(false);
        map.easeTo({ center: (f.geometry as any).coordinates, zoom: zoom + 0.5 });
      });
      map.on('click', (e) => {
        const hit = map.queryRenderedFeatures(
          [
            [e.point.x - 14, e.point.y - 14],
            [e.point.x + 14, e.point.y + 14],
          ],
          { layers: ['spot', 'cluster'] },
        );
        if (hit.some((f) => f.layer.id === 'cluster')) return;
        const spot = hit.find((f) => f.layer.id === 'spot');
        latest.current.onSelect(spot ? String(spot.properties.id) : null);
      });
      for (const layer of ['spot', 'cluster']) {
        map.on('mouseenter', layer, () => (map.getCanvas().style.cursor = 'pointer'));
        map.on('mouseleave', layer, () => (map.getCanvas().style.cursor = ''));
      }
      ready.current = true;
    });

    const resize = new ResizeObserver(() => map.resize());
    resize.observe(el);
    return () => {
      clearTimeout(foldCredit);
      resize.disconnect();
      ready.current = false;
      playerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Data hřišť.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const update = () => (map.getSource('spots') as GeoJSONSource | undefined)?.setData(toGeoJSON(props));
    if (ready.current) update();
    else map.once('load', update);
  }, [props.spots, props.visitedIds, props.selectedId]);

  // Okruh kolem hráče (přepočet nejvýš při posunu o ~50 m).
  const rangeKey = props.position ? `${props.position.lat.toFixed(3)},${props.position.lon.toFixed(3)}` : '';
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const update = () => (map.getSource('range') as GeoJSONSource | undefined)?.setData(rangeCircle(props.position, props.rangeM));
    if (ready.current) update();
    else map.once('load', update);
  }, [rangeKey, props.rangeM]);

  // Trasa běhu a okruh.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const update = () => {
      const line = (coords: [number, number][] = []) => ({ type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: coords } });
      (map.getSource('track') as GeoJSONSource | undefined)?.setData(line(props.track));
      (map.getSource('route') as GeoJSONSource | undefined)?.setData(line(props.routeLine));
      (map.getSource('hint') as GeoJSONSource | undefined)?.setData(line(props.hintLine));
    };
    if (ready.current) update();
    else map.once('load', update);
  }, [props.track, props.routeLine, props.hintLine]);

  // Postavička hráče.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !props.position) return;
    if (!playerRef.current) {
      const root = document.createElement('div');
      root.className = 'gm-player';
      root.innerHTML = '<div class="gm-pulse"></div><div class="gm-cone"></div><div class="gm-shadow"></div>';
      const img = document.createElement('img');
      img.className = 'gm-avatar';
      img.alt = 'Ty';
      root.appendChild(img);
      const marker = new maplibregl.Marker({ element: root, anchor: 'center', pitchAlignment: 'viewport', rotationAlignment: 'viewport' })
        .setLngLat([props.position.lon, props.position.lat])
        .addTo(map);
      playerRef.current = { marker, cone: root.querySelector('.gm-cone') as HTMLDivElement, img };
    }
    playerRef.current.marker.setLngLat([props.position.lon, props.position.lat]);
  }, [props.position]);

  useEffect(() => {
    if (!playerRef.current) return;
    const img = playerRef.current.img;
    img.src = props.avatar.photo || avatarDataUri(props.avatar, { ring: colors.accent });
    img.style.border = props.avatar.photo ? `3px solid ${colors.accent}` : 'none';
    img.style.background = props.avatar.photo ? colors.cardAlt : 'transparent';
  }, [props.avatar, props.position != null]);

  // Kužel výhledu podle kompasu (relativně k natočení mapy).
  useEffect(() => {
    const map = mapRef.current;
    const player = playerRef.current;
    if (!map || !player) return;
    const update = () => {
      if (props.heading == null) {
        player.cone.style.display = 'none';
        return;
      }
      player.cone.style.display = 'block';
      player.cone.style.transform = `rotate(${props.heading - map.getBearing()}deg)`;
    };
    update();
    map.on('rotate', update);
    return () => {
      map.off('rotate', update);
    };
  }, [props.heading, props.position != null]);

  // Sledování hráče.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !(props.follow || props.locked) || !props.position) return;
    map.easeTo({
      center: [props.position.lon, props.position.lat],
      zoom: props.locked ? map.getZoom() : map.getZoom() < FOLLOW_ZOOM - 1 ? FOLLOW_ZOOM : map.getZoom(),
      pitch: props.locked ? pitchFor(map.getZoom()) : FOLLOW_PITCH,
      bearing: props.heading ?? map.getBearing(),
      duration: 700,
    });
  }, [props.follow, props.locked, props.position, props.heading]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !props.flyTo) return;
    map.flyTo({ center: [props.flyTo.lon, props.flyTo.lat], zoom: 16, pitch: 45, speed: 1.6 });
  }, [props.flyTo?.key]);

  return <View ref={container} style={{ flex: 1, backgroundColor: '#a9d99b' }} />;
}
