import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AvatarView from '../components/AvatarView';
import GameMap from '../components/GameMap';
import SpotCard from '../components/SpotCard';
import WalkPanel from '../components/WalkPanel';
import { Icon, ProgressBar } from '../components/ui';
import { bearingDeg, distanceM, formatDistance, isApple, openNavigation } from '../lib/geo';
import { SPOTS_BY_ID, useApp } from '../state';
import { colors, radius, shadow, alpha } from '../theme';

// Střed ČR pro případ, že poloha není k dispozici.
const CZ_CENTER = { lat: 49.8, lon: 15.5 };
/** Okruh kolem hráče, ve kterém ukazujeme nejbližší hřiště. */
const NEARBY_M = 3000;

export default function MapScreen() {
  const app = useApp();
  const insets = useSafeAreaInsets();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const pos = app.location.coords;
  const [mapBearing, setMapBearing] = useState(0);
  const { width: W, height: H } = useWindowDimensions();
  // Šipky k nejbližším hřištím mimo obrazovku (dál než ~250 m).
  const pointers = useMemo(() => {
    if (!pos || !app.byDistance) return [];
    const bearing = app.compass.heading ?? mapBearing;
    if (app.walk) {
      const t = SPOTS_BY_ID.get(app.walk.spotId);
      if (!t) return [];
      const d = distanceM(pos, t);
      return d > 120 ? [{ spot: t, d, angle: ((bearingDeg(pos, t) - bearing) * Math.PI) / 180 }] : [];
    }
    return app.byDistance
      .filter((x) => x.d > 250)
      .slice(0, 8)
      .map((x) => ({ ...x, angle: ((bearingDeg(pos, x.spot) - bearing) * Math.PI) / 180 }))
      // Šipky stejným směrem by se překrývaly: nech jen tu bližší.
      .filter((x, i, all) => !all.slice(0, i).some((o) => Math.abs(Math.atan2(Math.sin(x.angle - o.angle), Math.cos(x.angle - o.angle))) < 0.45))
      .slice(0, 3);
  }, [app.byDistance, mapBearing, app.compass.heading, app.walk]);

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


  return (
    <View style={styles.root}>
      <GameMap
        spots={app.spots}
        initialCenter={initialCenter}
        position={pos}
        heading={app.compass.heading}
        avatar={app.avatar}
        locked
        follow={pos != null}
        onFollowChange={() => {}}
        selectedId={selectedId}
        visitedIds={app.visitedIds}
        onSelect={(id) => {
          setSelectedId(id);
        }}
        flyTo={null}
        onBearingChange={setMapBearing}
        rangeM={app.walk ? undefined : NEARBY_M}
        routeLine={app.walk?.path}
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

      {/* Šipky k hřištím mimo obrazovku */}
      {pointers.map((p) => {
        // Bod na elipse kolem hráče (střed mapy), mimo horní lištu a spodní kartu.
        const cx = W / 2;
        const cy = H * 0.42;
        const rx = W / 2 - 70;
        const ry = H * 0.2;
        const x = cx + Math.sin(p.angle) * rx;
        const y = cy - Math.cos(p.angle) * ry;
        return (
          <Pressable
            key={p.spot.id}
            onPress={() => setSelectedId(p.spot.id)}
            style={[styles.pointer, { left: x - 60, top: y - 22 }]}
            accessibilityRole="button"
            accessibilityLabel={`${p.spot.name}, ${formatDistance(p.d)}`}
          >
            <View style={[styles.arrow, { transform: [{ rotate: `${p.angle}rad` }] }]}>
              <Icon name="navigation" size={18} color={colors.accentText} />
            </View>
            <View style={{ flexShrink: 1 }}>
              <Text style={styles.pointerDist}>{formatDistance(p.d)}</Text>
              <Text style={styles.pointerName} numberOfLines={1}>
                {p.spot.name}
              </Text>
            </View>
          </Pressable>
        );
      })}

      {/* Tlačítka vpravo */}
      <View style={[styles.side, { top: insets.top + 80 }]}>
        {app.compass.needsPermission && (
          <Pressable onPress={app.compass.enable} style={styles.round} accessibilityRole="button" accessibilityLabel="Zapnout kompas, mapa se bude otáčet podle tebe">
            <Icon name="compass-outline" size={24} />
          </Pressable>
        )}
        <Pressable onPress={() => app.push({ name: 'addSpot' })} style={styles.round} accessibilityRole="button" accessibilityLabel="Přidat hřiště">
          <Icon name="map-marker-plus" size={22} color={colors.accent} />
        </Pressable>
      </View>

      {/* Spodní karta */}
      <View style={[styles.bottom, { paddingBottom: 10 }]} pointerEvents="box-none">
        {(app.location.status === 'denied' || app.location.status === 'error') && (
          <Pressable onPress={app.location.retry} style={[styles.notice, { borderColor: colors.gold, borderWidth: 1 }]} accessibilityRole="button">
            <Icon name="map-marker-off" size={22} color={colors.gold} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.noticeText, { fontWeight: '800' }]}>
                {app.location.status === 'denied' ? 'Nemám povolenou tvou polohu' : 'Polohu se nedaří zjistit'}
              </Text>
              <Text style={styles.noticeText}>
                {app.location.status === 'denied'
                  ? 'iPhone: Nastavení → Soukromí → Polohové služby → Safari → Při používání + Přesná poloha. Android: ikona zámku vedle adresy → Oprávnění → Poloha. Pak ťukni sem.'
                  : 'Zapni v telefonu polohu (GPS) a ťukni sem pro nový pokus.'}
              </Text>
            </View>
            <Icon name="refresh" size={22} color={colors.gold} />
          </Pressable>
        )}
        {app.location.status === 'loading' && (
          <View style={styles.notice}>
            <Icon name="crosshairs-question" size={18} color={colors.muted} />
            <Text style={styles.noticeText}>Hledám tvou polohu… (povol ji, až se prohlížeč zeptá)</Text>
          </View>
        )}
        {pos && pos.accuracyM != null && pos.accuracyM > 150 && (
          <Pressable onPress={app.location.retry} style={styles.notice} accessibilityRole="button">
            <Icon name="crosshairs-question" size={18} color={colors.gold} />
            <Text style={styles.noticeText}>
              Poloha je nepřesná (±{Math.round(pos.accuracyM)} m). Zapni GPS a „Přesnou polohu“ pro prohlížeč, chvíli to trvá.
            </Text>
          </Pressable>
        )}
        {app.walk && SPOTS_BY_ID.get(app.walk.spotId) && <WalkPanel />}
        {!app.walk && cardSpot && (
          <SpotCard
            spot={cardSpot}
            distance={cardDistance}
            label={selected ? undefined : nearbyCount > 1 ? `Nejbližší hřiště · ${nearbyCount} do 3 km` : 'Nejbližší hřiště'}
            visited={app.visitedIds.has(cardSpot.id)}
            onOpen={() => app.push({ name: 'spot', spotId: cardSpot.id })}
            onShow={pos ? () => app.startWalk(cardSpot.id, pos) : () => openNavigation(isApple() ? 'apple' : 'mapy', cardSpot)}
            onClose={selected ? () => setSelectedId(null) : undefined}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pointer: {
    position: 'absolute',
    width: 120,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: 5,
    paddingRight: 8,
    borderRadius: 22,
    backgroundColor: alpha(colors.card, 0.9),
    borderWidth: 1,
    borderColor: colors.border,
  },
  arrow: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  pointerDist: { color: colors.text, fontWeight: '900', fontSize: 13 },
  pointerName: { color: colors.muted, fontSize: 10 },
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
