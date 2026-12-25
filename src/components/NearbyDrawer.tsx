// Vysouvací lišta vpravo na mapě: hřiště v okolí. Dokud ji hráč neotevře, na mapě nic nepřekáží.
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { formatDistance } from '../lib/geo';
import { colors, shadow, alpha } from '../theme';
import type { Spot } from '../types';
import { placeLine } from './SpotCard';
import { Icon, Muted } from './ui';

const WIDTH = 300;

type Props = {
  open: boolean;
  items: { spot: Spot; d: number }[];
  visitedIds: Set<string>;
  top: number;
  onPick: (spot: Spot) => void;
  onClose: () => void;
};

export default function NearbyDrawer({ open, items, visitedIds, top, onPick, onClose }: Props) {
  const x = useRef(new Animated.Value(WIDTH)).current;
  const [mounted, setMounted] = useState(open);
  useEffect(() => {
    if (open) setMounted(true);
    const anim = Animated.timing(x, { toValue: open ? 0 : WIDTH, duration: 200, useNativeDriver: false });
    anim.start(({ finished }) => finished && !open && setMounted(false));
    return () => anim.stop();
  }, [open]);

  if (!mounted) return null;
  return (
    <View style={styles.layer} pointerEvents={open ? 'auto' : 'none'}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel="Zavřít seznam" />
      <Animated.View style={[styles.panel, { paddingTop: top, transform: [{ translateX: x }] }]}>
        <View style={styles.head}>
          <Text style={styles.title}>Hřiště v okolí</Text>
          <Pressable onPress={onClose} style={styles.close} accessibilityRole="button" accessibilityLabel="Zavřít hřiště v okolí">
            <Icon name="close" size={24} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ paddingBottom: 16 }}>
          {items.length === 0 && <Muted style={{ padding: 16 }}>Až zjistím tvou polohu, uvidíš tu nejbližší hřiště.</Muted>}
          {items.map(({ spot, d }) => (
            <Pressable key={spot.id} onPress={() => onPick(spot)} style={styles.row} accessibilityRole="button" accessibilityLabel={`${spot.name}, ${formatDistance(d)}`}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={2}>
                  {spot.name}
                </Text>
                <Muted style={{ fontSize: 13 }}>{placeLine(spot)}</Muted>
              </View>
              {visitedIds.has(spot.id) && <Icon name="check-bold" size={16} color={colors.gold} />}
              <Text style={styles.dist}>{formatDistance(d)}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: alpha('#000000', 0.25) },
  panel: { position: 'absolute', top: 0, right: 0, bottom: 0, width: WIDTH, maxWidth: '85%', backgroundColor: colors.bg, ...shadow },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 16, paddingRight: 8 },
  title: { color: colors.text, fontSize: 20, fontWeight: '800' },
  close: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 60, paddingHorizontal: 16, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border },
  name: { color: colors.text, fontSize: 16, fontWeight: '700' },
  dist: { color: colors.text, fontSize: 15, fontWeight: '700' },
});
