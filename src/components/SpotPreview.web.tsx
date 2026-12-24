// Náhled místa hřiště: nehybný výřez mapy (OpenStreetMap / OpenFreeMap) s bodem hřiště.
import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { colors, alpha } from '../theme';
import { gameStyle } from './mapStyle';

export default function SpotPreview({ lat, lon }: { lat: number; lon: number }) {
  const ref = useRef<any>(null);
  useEffect(() => {
    const el = ref.current as unknown as HTMLElement;
    const map = new maplibregl.Map({
      container: el,
      style: gameStyle,
      center: [lon, lat],
      zoom: 17.2,
      pitch: 50,
      bearing: -20,
      interactive: false,
      attributionControl: false,
    });
    map.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: '© OpenStreetMap · OpenFreeMap' }), 'top-right');
    const dot = document.createElement('div');
    dot.style.cssText = `width:26px;height:26px;border-radius:50%;background:${colors.accent};border:4px solid ${colors.bg};box-shadow:0 0 0 8px ${alpha(colors.accent, 0.35)},0 6px 14px rgba(0,0,0,.5)`;
    new maplibregl.Marker({ element: dot }).setLngLat([lon, lat]).addTo(map);
    return () => map.remove();
  }, [lat, lon]);
  return <View ref={ref} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />;
}
