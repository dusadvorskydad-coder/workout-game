// Náhled hřiště: fotka od hráčů, jinak letecký snímek (ortofoto ČÚZK, otevřená data, © ČÚZK).
import { Image, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors } from '../theme';

const ORTO = 'https://ags.cuzk.cz/arcgis1/rest/services/ORTOFOTO_WM/MapServer/tile';
const Z = 19;
const TILE = 256;

function worldPx(lat: number, lon: number, z: number) {
  const n = TILE * 2 ** z;
  const x = ((lon + 180) / 360) * n;
  const s = Math.sin((lat * Math.PI) / 180);
  const y = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n;
  return { x, y };
}

/** Kolik metrů zabírá jeden pixel snímku v dané zeměpisné šířce. */
function metersPerPx(lat: number, z: number) {
  return (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** z;
}

type Props = {
  lat: number;
  lon: number;
  width: number;
  height: number;
  /** Kolik metrů terénu má být vidět na šířku. */
  meters?: number;
  photo?: string | null;
  style?: StyleProp<ViewStyle>;
  /** Malý štítek ČÚZK / Foto v rohu. */
  label?: boolean;
  /** Zvýraznit střed (bod hřiště). */
  marker?: boolean;
};

export default function SpotThumb({ lat, lon, width, height, meters = 70, photo, style, label = true, marker = true }: Props) {
  if (photo) {
    return (
      <View style={[{ width, height, overflow: 'hidden', backgroundColor: colors.cardAlt }, style]}>
        <Image source={{ uri: photo }} style={{ width, height }} resizeMode="cover" accessibilityLabel="Fotka hřiště" />
        {label && <Text style={styles.badge}>foto</Text>}
      </View>
    );
  }
  // Měřítko: kolik obrazovkových bodů připadá na jeden pixel snímku.
  const scale = width / (meters / metersPerPx(lat, Z));
  const c = worldPx(lat, lon, Z);
  const left = c.x - width / 2 / scale;
  const top = c.y - height / 2 / scale;
  const right = c.x + width / 2 / scale;
  const bottom = c.y + height / 2 / scale;
  const tiles: { x: number; y: number }[] = [];
  for (let ty = Math.floor(top / TILE); ty <= Math.floor(bottom / TILE); ty++)
    for (let tx = Math.floor(left / TILE); tx <= Math.floor(right / TILE); tx++) tiles.push({ x: tx, y: ty });
  const size = TILE * scale;

  return (
    <View style={[{ width, height, overflow: 'hidden', backgroundColor: '#2f3d2c' }, style]} accessibilityLabel="Letecký snímek hřiště">
      {tiles.map((t) => (
        <Image
          key={`${t.x}-${t.y}`}
          source={{ uri: `${ORTO}/${Z}/${t.y}/${t.x}` }}
          style={{ position: 'absolute', left: (t.x * TILE - left) * scale, top: (t.y * TILE - top) * scale, width: size + 0.5, height: size + 0.5 }}
        />
      ))}
      {marker && (
        <View pointerEvents="none" style={[styles.ring, { left: width / 2 - 14, top: height / 2 - 14 }]}>
          <View style={styles.dot} />
        </View>
      )}
      {label && <Text style={styles.badge}>© ČÚZK</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  ring: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent },
  badge: {
    position: 'absolute',
    right: 4,
    bottom: 3,
    color: '#fff',
    fontSize: 9,
    fontWeight: '700',
    textShadowColor: 'rgba(0,0,0,0.9)',
    textShadowRadius: 3,
  },
});
