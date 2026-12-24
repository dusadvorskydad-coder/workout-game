// Výběr místa na leteckém snímku (ortofoto ČÚZK) se zaměřovačem uprostřed.
import { useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { colors } from '../theme';
import type { PickLocationProps } from './PickLocation.types';

export default function PickLocation({ initial, onChange, height, flyTo }: PickLocationProps) {
  const host = useRef<any>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const cb = useRef(onChange);
  cb.current = onChange;

  useEffect(() => {
    const m = new maplibregl.Map({
      container: host.current as HTMLElement,
      style: {
        version: 8,
        sources: {
          orto: {
            type: 'raster',
            tiles: ['https://ags.cuzk.cz/arcgis1/rest/services/ORTOFOTO_WM/MapServer/tile/{z}/{y}/{x}'],
            tileSize: 256,
            maxzoom: 20,
            attribution: '© ČÚZK',
          },
        },
        layers: [{ id: 'orto', type: 'raster', source: 'orto' }],
      },
      center: [initial.lon, initial.lat],
      zoom: 18,
      maxZoom: 21,
      dragRotate: false,
      attributionControl: { compact: true },
    });
    m.touchZoomRotate.disableRotation();
    const report = () => {
      const c = m.getCenter();
      cb.current({ lat: c.lat, lon: c.lng });
    };
    m.on('moveend', report);
    map.current = m;
    return () => m.remove();
  }, []);

  useEffect(() => {
    if (flyTo && map.current) map.current.flyTo({ center: [flyTo.lon, flyTo.lat], zoom: 19 });
  }, [flyTo?.key]);

  return (
    <View style={{ height, borderRadius: 16, overflow: 'hidden', backgroundColor: '#2f3d2c' }}>
      {/* MapLibre přepíše position na relative, proto pevná velikost místo absoluteFill. */}
      <View ref={host} style={{ width: '100%', height }} />
      <View pointerEvents="none" style={styles.cross}>
        <View style={[styles.line, { width: 2, height: 44 }]} />
        <View style={[styles.line, { width: 44, height: 2, position: 'absolute' }]} />
        <View style={styles.ring} />
      </View>
      <Text pointerEvents="none" style={styles.hint}>
        Posuň snímek, ať je zaměřovač na hřišti
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  cross: { position: 'absolute', left: '50%', top: '50%', width: 44, height: 44, marginLeft: -22, marginTop: -22, alignItems: 'center', justifyContent: 'center' },
  line: { backgroundColor: '#fff', opacity: 0.9 },
  ring: { position: 'absolute', width: 30, height: 30, borderRadius: 15, borderWidth: 3, borderColor: colors.accent },
  hint: {
    position: 'absolute',
    top: 8,
    alignSelf: 'center',
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    overflow: 'hidden',
  },
});
