import { Pressable, StyleSheet, Text, View } from 'react-native';
import { equipmentInfo } from '../data/exercises';
import { formatDistance, formatWalk } from '../lib/geo';
import { colors, radius, shadow } from '../theme';
import type { Spot } from '../types';
import { Button, Icon } from './ui';
import SpotThumb from './SpotThumb';

type Props = {
  spot: Spot;
  distance: number | null;
  label?: string;
  visited: boolean;
  onOpen: () => void;
  onShow?: () => void;
  onClose?: () => void;
};

export function placeLine(spot: Spot): string {
  return [spot.district, spot.city].filter(Boolean).join(', ') || 'Česká republika';
}

export function AmenityIcons({ spot, size = 16 }: { spot: Spot; size?: number }) {
  const a = spot.amenities;
  return (
    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
      {a.waterM != null && <Icon name="water" size={size} color={colors.water} />}
      {a.benches > 0 && <Icon name="bench" size={size} color={colors.muted} />}
      {a.shelter && <Icon name="home-roof" size={size} color={colors.muted} />}
      {a.toilets && <Icon name="toilet" size={size} color={colors.muted} />}
      {a.lit && <Icon name="lightbulb-on-outline" size={size} color={colors.gold} />}
    </View>
  );
}

export default function SpotCard({ spot, distance, label, visited, onOpen, onShow, onClose }: Props) {
  const equipment = spot.equipment.slice(0, 5);
  return (
    <View style={styles.card}>
      <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={`Detail hřiště ${spot.name}`}>
        <View style={styles.top}>
          <SpotThumb lat={spot.lat} lon={spot.lon} width={76} height={76} meters={55} style={{ borderRadius: 14 }} label={false} />
          <View style={{ flex: 1 }}>
            {label && <Text style={styles.label}>{label}</Text>}
            <Text style={styles.name} numberOfLines={1}>
              {spot.name}
            </Text>
            <Text style={styles.place} numberOfLines={1}>
              {placeLine(spot)}
            </Text>
          </View>
          {visited && (
            <View style={styles.visited} accessibilityLabel="Navštíveno">
              <Icon name="check-decagram" size={22} color={colors.gold} />
            </View>
          )}
          {onClose && (
            <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Zavřít">
              <Icon name="close" size={22} color={colors.muted} />
            </Pressable>
          )}
        </View>
        <View style={styles.meta}>
          {distance != null && (
            <View style={styles.metaItem}>
              <Icon name="walk" size={16} color={colors.accent} />
              <Text style={styles.metaText}>
                {formatDistance(distance)} · {formatWalk(distance)}
              </Text>
            </View>
          )}
          <AmenityIcons spot={spot} />
        </View>
        {equipment.length > 0 && (
          <View style={styles.equipment}>
            {equipment.map((e) => {
              const info = equipmentInfo(e);
              return (
                <View key={e} style={styles.eq}>
                  <Icon name={info.icon} size={14} color={colors.accent} />
                  <Text style={styles.eqText}>{info.label}</Text>
                </View>
              );
            })}
            {spot.equipment.length > equipment.length && <Text style={styles.more}>+{spot.equipment.length - equipment.length}</Text>}
          </View>
        )}
      </Pressable>
      <View style={styles.buttons}>
        <Button title="Detail hřiště" icon="arrow-right" onPress={onOpen} small style={{ flex: 1 }} />
        {onShow && <Button title="Navigovat" icon="navigation-variant" variant="secondary" onPress={onShow} small />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, borderWidth: 1, borderColor: colors.border, ...shadow },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  label: { color: colors.accent, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 2 },
  name: { color: colors.text, fontSize: 19, fontWeight: '900' },
  place: { color: colors.muted, fontSize: 13, marginTop: 2 },
  visited: { paddingTop: 2 },
  meta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, flexWrap: 'wrap', gap: 8 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { color: colors.text, fontSize: 14, fontWeight: '600' },
  equipment: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  eq: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.cardAlt, borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 4 },
  eqText: { color: colors.text, fontSize: 12 },
  more: { color: colors.muted, fontSize: 12, alignSelf: 'center' },
  buttons: { flexDirection: 'row', gap: 8, marginTop: 12 },
});
