import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import PlaceSwitch from '../components/PlaceSwitch';
import { AmenityIcons } from '../components/SpotCard';
import SpotThumb from '../components/SpotThumb';
import { equipmentInfo } from '../data/exercises';
import { loadSpotPreviews, type SpotPreview } from '../lib/backend';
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
  const [previews, setPreviews] = useState<Record<string, SpotPreview>>({});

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
  // Bez vybraného města: všechna hřiště do 10 km podle vzdálenosti (napříč obcemi).
  const nearMode = city == null && app.byDistance != null;
  const citySpots = useMemo(() => {
    if (nearMode) return app.byDistance!.filter((x) => x.d <= 10000).slice(0, 40);
    if (!cityData) return [];
    return cityData.spots
      .map((s) => ({ spot: s, d: pos ? distanceM(pos, s) : null }))
      .sort((a, b) => (a.d != null && b.d != null ? a.d - b.d : a.spot.name.localeCompare(b.spot.name, 'cs')));
  }, [cityData, app.byDistance, nearMode]);

  // Načtení fotek a hodnocení pro zobrazená hřiště.
  const shownIds = [...citySpots.map((x) => x.spot.id), ...matchingSpots.map((x) => x.id)].join(',');
  useEffect(() => {
    if (!shownIds) return;
    loadSpotPreviews(shownIds.split(',')).then((p) => setPreviews((prev) => ({ ...prev, ...p }))).catch(() => {});
  }, [shownIds, app.activity]);

  const otherCities = cities.filter((c) => c.name !== shownCity).slice(0, 12);

  const header = (
    <View>
      <PlaceSwitch />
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
            <SpotRow key={s.id} spot={s} preview={previews[s.id]} d={pos ? distanceM(pos, s) : null} visited={app.visitedIds.has(s.id)} onPress={() => app.push({ name: 'spot', spotId: s.id })} />
          ))}
          {matchingCities.length === 0 && matchingSpots.length === 0 && <Muted style={{ marginTop: 16 }}>Nic jsme nenašli.</Muted>}
          <AddMissing onPress={() => app.push({ name: 'addSpot' })} />
        </View>
      ) : (
        shownCity && (
          <View style={styles.cityHead}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cityLabel}>{city ? 'Vybrané město' : 'Ve tvém okolí'}</Text>
              <Text style={styles.cityName}>{nearMode ? `Do 10 km · ${citySpots.length} hřišť` : shownCity}</Text>
            </View>
            {city && pos && (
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
        <SpotRow spot={item.spot} preview={previews[item.spot.id]} d={item.d} visited={app.visitedIds.has(item.spot.id)} onPress={() => app.push({ name: 'spot', spotId: item.spot.id })} />
      )}
      ListFooterComponent={
        q ? undefined : (
          <View>
            <AddMissing onPress={() => app.push({ name: 'addSpot' })} />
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

function AddMissing({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.addMissing} accessibilityRole="button">
      <Icon name="map-marker-plus" size={22} color={colors.accent} />
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle}>Chybí tu nějaké hřiště?</Text>
        <Text style={styles.rowSub}>Přidej ho na leteckém snímku, zvládneš to i z domova.</Text>
      </View>
      <Icon name="chevron-right" size={22} color={colors.muted} />
    </Pressable>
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

function SpotRow({ spot, preview, d, visited, onPress }: { spot: Spot; preview?: SpotPreview; d: number | null; visited: boolean; onPress: () => void }) {
  const kinds = [...new Map(spot.equipment.map((k) => [equipmentInfo(k).label, equipmentInfo(k)])).values()];
  return (
    <Pressable onPress={onPress} style={styles.spotRow} accessibilityRole="button" accessibilityLabel={`Hřiště ${spot.name}`}>
      <View>
        <SpotThumb lat={spot.lat} lon={spot.lon} width={96} height={96} meters={60} photo={preview?.photo} style={styles.thumb} />
        {visited && (
          <View style={styles.visited}>
            <Icon name="check-decagram" size={16} color={colors.gold} />
          </View>
        )}
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {spot.name}
        </Text>
        <Text style={styles.rowSub} numberOfLines={1}>
          {d != null ? `${formatDistance(d)} · ${formatWalk(d)}` : spot.city}
        </Text>
        {spot.locality ? (
          <Text style={styles.locality} numberOfLines={1}>
            {spot.locality}
          </Text>
        ) : null}
        <View style={styles.kinds}>
          {kinds.length > 0 ? (
            kinds.slice(0, 6).map((k) => (
              <View key={k.label} style={styles.kind} accessibilityLabel={k.label}>
                <Icon name={k.icon} size={14} color={colors.accent} />
              </View>
            ))
          ) : (
            <Text style={styles.rowSub}>
              {spot.stationCount} {spot.stationCount === 1 ? 'prvek' : spot.stationCount < 5 ? 'prvky' : 'prvků'}
            </Text>
          )}
          {kinds.length > 0 && <Text style={styles.kindText} numberOfLines={1}>{kinds.slice(0, 2).map((k) => k.label).join(', ')}{kinds.length > 2 ? '…' : ''}</Text>}
        </View>
        <View style={styles.kinds}>
          {preview?.rating != null && (
            <Text style={styles.rating}>
              ★ {preview.rating.toFixed(1).replace('.', ',')} <Text style={styles.rowSub}>({preview.ratings})</Text>
            </Text>
          )}
          <AmenityIcons spot={spot} size={14} />
          {spot.addedByUser && <Text style={styles.userAdded}>přidal hráč</Text>}
        </View>
      </View>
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
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    marginTop: 14,
    marginBottom: 8,
  },
  input: { flex: 1, color: colors.text, fontSize: 16, paddingVertical: 12, outlineStyle: 'none' } as any,
  cityHead: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 18, marginBottom: 6 },
  cityLabel: { color: colors.accent, fontSize: 12, fontWeight: '800',  },
  cityName: { color: colors.text, fontSize: 24, fontWeight: '900' },
  backHome: { flexDirection: 'row', alignItems: 'center', gap: 4, padding: 6 },
  backHomeText: { color: colors.accent, fontWeight: '700' },
  section: { color: colors.text, fontSize: 18, fontWeight: '800', marginTop: 26, marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  rowTitle: { color: colors.text, fontSize: 16, fontWeight: '700' },
  rowSub: { color: colors.muted, fontSize: 13, marginTop: 2 },
  cityIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  addMissing: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, marginTop: 14, borderRadius: radius.md, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.accent },
  spotRow: { flexDirection: 'row', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border, alignItems: 'center' },
  thumb: { borderRadius: 14 },
  visited: { position: 'absolute', top: 4, left: 4, backgroundColor: colors.bg, borderRadius: 10, padding: 2 },
  kinds: { flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' },
  kind: { width: 22, height: 22, borderRadius: 6, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  kindText: { color: colors.muted, fontSize: 12, marginLeft: 2, flexShrink: 1 },
  rating: { color: colors.gold, fontWeight: '800', fontSize: 13, marginRight: 4 },
  locality: { color: colors.text, fontSize: 12, opacity: 0.8 },
  userAdded: { color: colors.gold, fontSize: 11, fontWeight: '700' },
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
