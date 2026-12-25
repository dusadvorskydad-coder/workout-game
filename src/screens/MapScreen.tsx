import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AvatarView from '../components/AvatarView';
import GameMap from '../components/GameMap';
import NearbyDrawer from '../components/NearbyDrawer';
import SpotCard from '../components/SpotCard';
import WalkPanel from '../components/WalkPanel';
import { Icon, ProgressBar } from '../components/ui';
import { distanceM, isApple, openNavigation } from '../lib/geo';
import { fetchWalkRoute, progressOnPath } from '../lib/walk';
import { SPOTS_BY_ID, useApp } from '../state';
import { colors, radius, shadow, alpha } from '../theme';

// Střed ČR pro případ, že poloha není k dispozici.
const CZ_CENTER = { lat: 49.8, lon: 15.5 };
/** Okruh kolem hráče, ve kterém ukazujeme nejbližší hřiště. */
const NEARBY_M = 3000;
/** Co se vejde do seznamu v okolí. */
const LIST_M = 10000;

export default function MapScreen() {
  const app = useApp();
  const insets = useSafeAreaInsets();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const pos = app.location.coords;
  const nearest = app.byDistance?.[0] ?? null;
  const selected = selectedId ? SPOTS_BY_ID.get(selectedId) ?? null : null;
  const [listOpen, setListOpen] = useState(false);
  const nearby = useMemo(() => {
    const all = app.byDistance ?? [];
    const close = all.filter((x) => x.d < LIST_M);
    return (close.length ? close : all.slice(0, 5)).slice(0, 30);
  }, [app.byDistance]);

  // Načrtnutá trasa k nejbližšímu hřišti. Nová se stahuje, jen když se změní cíl nebo z ní hráč sejde.
  const [hint, setHint] = useState<{ spotId: string; path: [number, number][] } | null>(null);
  const hintAsk = useRef({ spotId: '', at: 0 });
  const target = nearest && nearest.d < LIST_M && nearest.d > 60 ? nearest.spot : null;
  const hintNow = target && pos && hint?.spotId === target.id ? progressOnPath(hint.path, pos) : null;
  const needHint = !app.walk && target != null && (hintNow == null || hintNow.offRouteM > 60);
  useEffect(() => {
    if (!needHint || !target || !pos) return;
    const last = hintAsk.current;
    if (last.spotId === target.id && Date.now() - last.at < 30000) return;
    hintAsk.current = { spotId: target.id, at: Date.now() };
    // Bez sítě přijde jen přímá čára, tu nekreslíme.
    fetchWalkRoute(pos, target).then((r) => r.real && setHint({ spotId: target.id, path: r.path }));
  }, [needHint, target?.id, pos]);
  const hintLine = useMemo<[number, number][] | undefined>(
    () => (!app.walk && hint && hintNow && pos ? [[pos.lon, pos.lat], ...hint.path.slice(hintNow.index)] : undefined),
    [app.walk, hint, hintNow?.index, target?.id, pos],
  );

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
        rangeM={app.walk ? undefined : NEARBY_M}
        routeLine={app.walk?.path}
        hintLine={hintLine}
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
          <Icon name="fire" size={20} color={app.streaks.current > 0 ? colors.accent : colors.muted} />
          <Text style={styles.streakText}>{app.streaks.current}</Text>
        </View>
        <Pressable
          style={styles.questPill}
          onPress={() => app.push({ name: 'quests' })}
          accessibilityRole="button"
          accessibilityLabel={app.difficulty ? `Dnes, splněno ${questsDone} ze ${app.quests.length}` : 'Nastavit denní úkoly'}
        >
          <Icon name="calendar-check" size={18} color={questsUnclaimed ? colors.accentText : colors.text} />
          <Text style={[styles.streakText, questsUnclaimed && { color: colors.accentText }]}>
            {app.difficulty ? `Dnes ${questsDone}/${app.quests.length}` : 'Dnes'}
          </Text>
          {questsUnclaimed && <View style={styles.questBg} />}
        </Pressable>
      </View>

      {/* Tlačítka vpravo */}
      <View style={[styles.side, { top: insets.top + 80 }]}>
        <Pressable onPress={() => setListOpen(true)} style={styles.round} accessibilityRole="button" accessibilityLabel="Hřiště v okolí">
          <Icon name="map-marker-multiple" size={24} />
        </Pressable>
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
        {!app.walk && selected && (
          <SpotCard
            spot={selected}
            distance={pos ? distanceM(pos, selected) : null}
            visited={app.visitedIds.has(selected.id)}
            onOpen={() => app.push({ name: 'spot', spotId: selected.id })}
            onShow={pos ? () => app.startWalk(selected.id, pos) : () => openNavigation(isApple() ? 'apple' : 'mapy', selected)}
            onClose={() => setSelectedId(null)}
          />
        )}
      </View>

      <NearbyDrawer
        open={listOpen}
        items={nearby}
        visitedIds={app.visitedIds}
        top={insets.top + 8}
        onClose={() => setListOpen(false)}
        onPick={(spot) => {
          setListOpen(false);
          if (app.walk) app.push({ name: 'spot', spotId: spot.id });
          else setSelectedId(spot.id);
        }}
      />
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
    borderRadius: radius.md,
    backgroundColor: alpha(colors.bg, 0.94),
    marginLeft: 8,
    overflow: 'hidden',
  },
  questBg: { ...StyleSheet.absoluteFill, backgroundColor: colors.accent, zIndex: -1 },
  root: { flex: 1, backgroundColor: colors.bg },
  hud: { position: 'absolute', left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  player: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: alpha(colors.bg, 0.94),
    borderRadius: radius.md,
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
  xpText: { color: colors.muted, fontSize: 12, marginTop: 2 },
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: alpha(colors.bg, 0.94),
    borderRadius: radius.md,
    paddingHorizontal: 12,
    height: 44,
    ...shadow,
  },
  streakText: { color: colors.text, fontWeight: '900', fontSize: 16 },
  side: { position: 'absolute', right: 12, gap: 10 },
  round: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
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
