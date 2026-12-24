import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AvatarView from '../components/AvatarView';
import GameMap from '../components/GameMap';
import SpotCard from '../components/SpotCard';
import { Icon, ProgressBar } from '../components/ui';
import { distanceM } from '../lib/geo';
import { SPOTS_BY_ID, useApp } from '../state';
import { colors, radius, shadow, alpha } from '../theme';

// Střed ČR pro případ, že poloha není k dispozici.
const CZ_CENTER = { lat: 49.8, lon: 15.5 };
/** Okruh kolem hráče, ve kterém ukazujeme nejbližší hřiště. */
const NEARBY_M = 3000;

export default function MapScreen() {
  const app = useApp();
  const insets = useSafeAreaInsets();
  const [follow, setFollow] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [flyTo, setFlyTo] = useState<{ lat: number; lon: number; key: number } | null>(null);
  const pos = app.location.coords;

  const nearest = app.byDistance?.[0] ?? null;
  const selected = selectedId ? SPOTS_BY_ID.get(selectedId) ?? null : null;
  const cardSpot = selected ?? nearest?.spot ?? null;
  const cardDistance = cardSpot && pos ? distanceM(pos, cardSpot) : null;
  const nearbyCount = useMemo(() => app.byDistance?.filter((x) => x.d < NEARBY_M).length ?? 0, [app.byDistance]);

  const initialCenter = pos ?? CZ_CENTER;
  const questsDone = app.quests.filter((q) => q.done).length;
  const questsUnclaimed = app.quests.some((q) => q.done && !q.claimed);

  // Při prvním spuštění nabídni výběr obtížnosti questů.
  useEffect(() => {
    if (app.questsReady && !app.difficulty && app.stack.length === 0) app.push({ name: 'quests' });
  }, [app.questsReady]);

  const recenter = () => {
    if (app.compass.needsPermission) app.compass.enable();
    if (pos) setFollow(true);
  };

  return (
    <View style={styles.root}>
      <GameMap
        spots={app.spots}
        initialCenter={initialCenter}
        position={pos}
        heading={app.compass.heading}
        avatar={app.avatar}
        follow={follow && pos != null}
        onFollowChange={setFollow}
        selectedId={selectedId}
        visitedIds={app.visitedIds}
        onSelect={(id) => {
          setSelectedId(id);
          if (id) setFollow(false);
        }}
        flyTo={flyTo}
        rangeM={NEARBY_M}
      />

      {/* Horní lišta: level, body a série */}
      <View style={[styles.hud, { top: insets.top + 10 }]} pointerEvents="box-none">
        <Pressable style={styles.player} onPress={() => app.goTab('profile')} accessibilityRole="button" accessibilityLabel="Můj profil">
          <AvatarView avatar={app.avatar} size={44} ring={colors.accent} />
          <View style={styles.levelBadge}>
            <Text style={styles.levelBadgeText}>{app.level.level}</Text>
          </View>
          <View style={{ width: 110, marginLeft: 10 }}>
            <Text style={styles.nick} numberOfLines={1}>
              {app.profile?.nickname ?? '…'}
            </Text>
            <ProgressBar value={app.level.progress} color={colors.xp} height={6} />
            <Text style={styles.xpText}>
              {app.xp - app.level.from} / {app.level.to - app.level.from} XP
            </Text>
          </View>
        </Pressable>
        <View style={styles.streak} accessibilityLabel={`Série ${app.streaks.current} dní`}>
          <Icon name="fire" size={20} color={app.streaks.current > 0 ? '#ff8a3d' : colors.muted} />
          <Text style={styles.streakText}>{app.streaks.current}</Text>
        </View>
        <Pressable
          style={styles.questPill}
          onPress={() => app.push({ name: 'quests' })}
          accessibilityRole="button"
          accessibilityLabel={app.difficulty ? `Denní questy, splněno ${questsDone} ze ${app.quests.length}` : 'Nastavit denní questy'}
        >
          <Icon name="star-four-points" size={18} color={questsUnclaimed ? colors.accentText : colors.gold} />
          <Text style={[styles.streakText, questsUnclaimed && { color: colors.accentText }]}>
            {app.difficulty ? `${questsDone}/${app.quests.length}` : 'Questy'}
          </Text>
          {questsUnclaimed && <View style={styles.questBg} />}
        </Pressable>
      </View>

      {/* Tlačítka vpravo */}
      <View style={[styles.side, { top: insets.top + 80 }]}>
        <Pressable
          onPress={recenter}
          style={[styles.round, follow && pos && styles.roundActive]}
          accessibilityRole="button"
          accessibilityLabel={app.compass.needsPermission ? 'Zapnout kompas a sledovat mě' : 'Sledovat mou polohu'}
        >
          <Icon name={app.compass.heading != null ? 'compass' : 'crosshairs-gps'} size={24} color={follow && pos ? colors.accentText : colors.text} />
        </Pressable>
        <Pressable
          onPress={() => {
            setFollow(false);
            setSelectedId(null);
            setFlyTo({ ...CZ_CENTER, key: Date.now() });
          }}
          style={styles.round}
          accessibilityRole="button"
          accessibilityLabel="Celá Česká republika"
        >
          <Icon name="map-outline" size={22} />
        </Pressable>
        <Pressable onPress={() => app.push({ name: 'addSpot' })} style={styles.round} accessibilityRole="button" accessibilityLabel="Přidat hřiště">
          <Icon name="map-marker-plus" size={22} color={colors.accent} />
        </Pressable>
      </View>

      {/* Spodní karta */}
      <View style={[styles.bottom, { paddingBottom: 10 }]} pointerEvents="box-none">
        {app.location.status === 'denied' && (
          <View style={styles.notice}>
            <Icon name="map-marker-off" size={18} color={colors.gold} />
            <Text style={styles.noticeText}>Bez polohy uvidíš hřiště, ale check-in a ověřené výsledky nepůjdou. Povol polohu v nastavení prohlížeče.</Text>
          </View>
        )}
        {app.location.status === 'loading' && (
          <View style={styles.notice}>
            <Icon name="crosshairs-question" size={18} color={colors.muted} />
            <Text style={styles.noticeText}>Hledám tvou polohu…</Text>
          </View>
        )}
        {cardSpot && (
          <SpotCard
            spot={cardSpot}
            distance={cardDistance}
            label={selected ? undefined : nearbyCount > 1 ? `Nejbližší hřiště · ${nearbyCount} do 3 km` : 'Nejbližší hřiště'}
            visited={app.visitedIds.has(cardSpot.id)}
            onOpen={() => app.push({ name: 'spot', spotId: cardSpot.id })}
            onShow={() => {
              setFollow(false);
              setSelectedId(cardSpot.id);
              setFlyTo({ lat: cardSpot.lat, lon: cardSpot.lon, key: Date.now() });
            }}
            onClose={selected ? () => setSelectedId(null) : undefined}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  questPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 22,
    backgroundColor: alpha(colors.card, 0.92),
    borderWidth: 1,
    borderColor: colors.border,
    marginLeft: 8,
    overflow: 'hidden',
  },
  questBg: { ...StyleSheet.absoluteFill, backgroundColor: colors.accent, zIndex: -1 },
  root: { flex: 1, backgroundColor: colors.bg },
  hud: { position: 'absolute', left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  player: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: alpha(colors.bg, 0.88),
    borderRadius: radius.pill,
    paddingVertical: 6,
    paddingLeft: 6,
    paddingRight: 16,
    ...shadow,
  },
  levelBadge: {
    position: 'absolute',
    left: 36,
    bottom: 2,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.xp,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: colors.bg,
  },
  levelBadgeText: { color: '#fff', fontSize: 11, fontWeight: '900' },
  nick: { color: colors.text, fontWeight: '800', fontSize: 14, marginBottom: 4 },
  xpText: { color: colors.muted, fontSize: 10, marginTop: 2 },
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: alpha(colors.bg, 0.88),
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 10,
    ...shadow,
  },
  streakText: { color: colors.text, fontWeight: '900', fontSize: 16 },
  side: { position: 'absolute', right: 12, gap: 10 },
  round: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: alpha(colors.bg, 0.9),
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
  },
  roundActive: { backgroundColor: colors.accent },
  bottom: { position: 'absolute', left: 10, right: 10, bottom: 0, gap: 8 },
  notice: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    backgroundColor: alpha(colors.bg, 0.92),
    borderRadius: radius.md,
    padding: 12,
  },
  noticeText: { color: colors.text, fontSize: 13, flex: 1 },
});
