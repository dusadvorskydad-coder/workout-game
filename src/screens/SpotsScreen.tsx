import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AmenityIcons } from '../components/SpotCard';
import { Icon, Muted } from '../components/ui';
import { distanceM, formatDistance, formatWalk } from '../lib/geo';
import { SPOTS, useApp } from '../state';
import { colors, radius } from '../theme';
import type { Spot } from '../types';

type City = { name: string; spots: Spot[]; d: number | null };

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export default function SpotsScreen() {
  const app = useApp();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [city, setCity] = useState<string | null>(null);
  const pos = app.location.coords;

  const cities: City[] = useMemo(() => {
    const map = new Map<string, Spot[]>();
    for (const s of SPOTS) {
      const key = s.city ?? 'Ostatní';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(s);
    }
    const list = [...map.entries()].map(([name, spots]) => ({
      name,
      spots,
      d: pos ? Math.min(...spots.map((s) => distanceM(pos, s))) : null,
    }));
    return list.sort((a, b) => (a.d != null && b.d != null ? a.d - b.d : b.spots.length - a.spots.length || a.name.localeCompare(b.name, 'cs')));
  }, [app.byDistance]);

  // Výchozí město = to s nejbližším hřištěm.
  const homeCity = pos ? cities[0]?.name ?? null : null;
  const shownCity = city ?? homeCity;

  const q = norm(query.trim());
  const matchingCities = q ? cities.filter((c) => norm(c.name).includes(q)) : [];
  const matchingSpots = q.length >= 3 ? SPOTS.filter((s) => norm(s.name).includes(q)).slice(0, 20) : [];

  const cityData = cities.find((c) => c.name === shownCity);
  const citySpots = useMemo(() => {
    if (!cityData) return [];
    return cityData.spots
      .map((s) => ({ spot: s, d: pos ? distanceM(pos, s) : null }))
      .sort((a, b) => (a.d != null && b.d != null ? a.d - b.d : a.spot.name.localeCompare(b.spot.name, 'cs')));
  }, [cityData, app.byDistance]);

  const otherCities = cities.filter((c) => c.name !== shownCity).slice(0, 12);

  const header = (
    <View>
      <Text style={styles.title}>Hřiště</Text>
      <Muted>
        {SPOTS.length} workoutových hřišť v {cities.length} obcích v ČR
      </Muted>
      <View style={styles.search}>
        <Icon name="magnify" size={20} color={colors.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Hledat město nebo hřiště"
          placeholderTextColor={colors.muted}
          style={styles.input}
          accessibilityLabel="Hledat město nebo hřiště"
        />
        {query !== '' && (
          <Pressable onPress={() => setQuery('')} accessibilityRole="button" accessibilityLabel="Smazat hledání">
            <Icon name="close-circle" size={18} color={colors.muted} />
          </Pressable>
        )}
      </View>

      {q !== '' ? (
        <View>
          {matchingCities.slice(0, 15).map((c) => (
            <CityRow key={c.name} city={c} onPress={() => { setCity(c.name); setQuery(''); }} />
          ))}
          {matchingSpots.map((s) => (
            <SpotRow key={s.id} spot={s} d={pos ? distanceM(pos, s) : null} visited={app.visitedIds.has(s.id)} onPress={() => app.push({ name: 'spot', spotId: s.id })} />
          ))}
          {matchingCities.length === 0 && matchingSpots.length === 0 && <Muted style={{ marginTop: 16 }}>Nic jsme nenašli.</Muted>}
        </View>
      ) : (
        shownCity && (
          <View style={styles.cityHead}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cityLabel}>{city && city !== homeCity ? 'Vybrané město' : 'Ve tvém okolí'}</Text>
              <Text style={styles.cityName}>{shownCity}</Text>
            </View>
            {city && city !== homeCity && homeCity && (
              <Pressable onPress={() => setCity(null)} style={styles.backHome} accessibilityRole="button">
                <Icon name="crosshairs-gps" size={16} color={colors.accent} />
                <Text style={styles.backHomeText}>Moje okolí</Text>
              </Pressable>
            )}
          </View>
        )
      )}
      {q === '' && !shownCity && <Muted style={{ marginTop: 16 }}>Povol polohu, ať vidíš hřiště ve svém okolí, nebo si vyber město.</Muted>}
    </View>
  );

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 16, paddingTop: insets.top + 16, paddingBottom: 40 }}
      data={q ? [] : citySpots}
      keyExtractor={(x) => x.spot.id}
      ListHeaderComponent={header}
      renderItem={({ item }) => (
        <SpotRow spot={item.spot} d={item.d} visited={app.visitedIds.has(item.spot.id)} onPress={() => app.push({ name: 'spot', spotId: item.spot.id })} />
      )}
      ListFooterComponent={
        q ? undefined : (
          <View>
            <Text style={styles.section}>{pos ? 'Další města poblíž' : 'Města s nejvíc hřišti'}</Text>
            {otherCities.map((c) => (
              <CityRow key={c.name} city={c} onPress={() => setCity(c.name)} />
            ))}
          </View>
        )
      }
    />
  );
}

function CityRow({ city, onPress }: { city: City; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.row} accessibilityRole="button" accessibilityLabel={`${city.name}, ${city.spots.length} hřišť`}>
      <View style={styles.cityIcon}>
        <Icon name="city-variant-outline" size={20} color={colors.accent} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle}>{city.name}</Text>
        <Text style={styles.rowSub}>
          {city.spots.length} {city.spots.length === 1 ? 'hřiště' : city.spots.length < 5 ? 'hřiště' : 'hřišť'}
          {city.d != null ? ` · nejbližší ${formatDistance(city.d)}` : ''}
        </Text>
      </View>
      <Icon name="chevron-right" size={22} color={colors.muted} />
    </Pressable>
  );
}

function SpotRow({ spot, d, visited, onPress }: { spot: Spot; d: number | null; visited: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.row} accessibilityRole="button" accessibilityLabel={`Hřiště ${spot.name}`}>
      <View style={[styles.spotIcon, visited && { borderColor: colors.gold }]}>
        <Icon name={visited ? 'check-decagram' : 'arm-flex'} size={20} color={visited ? colors.gold : colors.accent} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {spot.name}
        </Text>
        <Text style={styles.rowSub} numberOfLines={1}>
          {d != null ? `${formatDistance(d)} · ${formatWalk(d)} · ` : ''}
          {spot.stationCount} {spot.stationCount === 1 ? 'prvek' : spot.stationCount < 5 ? 'prvky' : 'prvků'}
        </Text>
      </View>
      <AmenityIcons spot={spot} size={14} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 30, fontWeight: '900', marginBottom: 2 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.card,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    marginTop: 14,
    marginBottom: 8,
  },
  input: { flex: 1, color: colors.text, fontSize: 16, paddingVertical: 12, outlineStyle: 'none' } as any,
  cityHead: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 18, marginBottom: 6 },
  cityLabel: { color: colors.accent, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.6 },
  cityName: { color: colors.text, fontSize: 24, fontWeight: '900' },
  backHome: { flexDirection: 'row', alignItems: 'center', gap: 4, padding: 6 },
  backHomeText: { color: colors.accent, fontWeight: '700' },
  section: { color: colors.text, fontSize: 18, fontWeight: '800', marginTop: 26, marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  rowTitle: { color: colors.text, fontSize: 16, fontWeight: '700' },
  rowSub: { color: colors.muted, fontSize: 13, marginTop: 2 },
  cityIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  spotIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
