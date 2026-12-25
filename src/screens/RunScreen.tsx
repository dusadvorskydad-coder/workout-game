import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import GameMap from '../components/GameMap';
import { Button, Card, ErrorText, Icon, Muted, SectionTitle } from '../components/ui';
import { loadSpotResults, saveRun, submitResult } from '../lib/backend';
import { XP } from '../lib/game';
import { distanceM, formatDistance } from '../lib/geo';
import { nearbyRoutes, routeFromId, type SpotRoute } from '../lib/routes';
import { formatValue, leaderboard } from '../lib/season';
import { downloadGpx, formatDuration, formatPace, simplify, useRun } from '../lib/useRun';
import { SPOTS, SPOTS_BY_ID, useApp } from '../state';
import { colors, radius, shadow } from '../theme';
import type { Challenge, Result } from '../types';

function routeChallenge(route: SpotRoute): Challenge {
  return { id: route.id, name: 'Okruh', kind: 'time', better: 'lower', summary: '', rules: [], exercises: [], needs: [] };
}

export default function RunScreen() {
  const app = useApp();
  const insets = useSafeAreaInsets();
  const [voice, setVoice] = useState(true);
  const run = useRun({ voice });
  const [route, setRoute] = useState<SpotRoute | null>(null);
  const [reached, setReached] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [routeResults, setRouteResults] = useState<Result[]>([]);
  const pos = app.location.coords;

  // Okruh vybraný v detailu hřiště.
  useEffect(() => {
    if (!app.pendingRoute) return;
    setRoute(routeFromId(app.pendingRoute, SPOTS_BY_ID));
    app.setPendingRoute(null);
  }, [app.pendingRoute]);

  useEffect(() => {
    if (!route) return;
    loadSpotResults(route.stops[0].spot.id).then(setRouteResults).catch(() => {});
  }, [route?.id]);

  const routes = useMemo(() => (pos ? nearbyRoutes(SPOTS, pos) : []), [app.byDistance]);

  // Kontrola zastávek okruhu podle aktuální polohy.
  const last = run.points[run.points.length - 1];
  useEffect(() => {
    if (!route || !last || run.status !== 'running') return;
    for (const stop of route.stops) {
      if (!reached.has(stop.spot.id) && distanceM(last, stop.spot) <= stop.spot.radiusM + 40) {
        setReached((r) => new Set(r).add(stop.spot.id));
        app.toast(`Zastávka: ${stop.spot.name}. Teď ${stop.task}!`, { icon: 'map-marker-check' });
      }
    }
  }, [last]);

  const track = useMemo(() => run.points.map((p) => [p.lon, p.lat] as [number, number]), [run.points]);
  const routeLine = useMemo(() => route?.stops.map((s) => [s.spot.lon, s.spot.lat] as [number, number]), [route]);
  const avgPace = run.distance > 50 ? run.elapsed / (run.distance / 1000) : null;
  const routeDone = route != null && reached.size === route.stops.length;

  const start = () => {
    setReached(new Set());
    setSaved(false);
    setError(null);
    run.start();
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await saveRun({
        at: run.startedAt ?? new Date().toISOString(),
        durationS: run.elapsed,
        distanceM: run.distance,
        routeId: routeDone ? route!.id : null,
        path: simplify(run.points),
      });
      if (routeDone) {
        await submitResult({ spotId: route!.stops[0].spot.id, challengeId: route!.id, value: Math.round(run.elapsed * 1000), verified: true });
      }
      const km = Math.min(10, Math.floor(run.distance / 1000));
      const xp = km * XP.runKm + (routeDone ? XP.route : 0);
      app.toast(routeDone ? 'Okruh dokončen!' : 'Běh uložen', { xp: xp || undefined, icon: 'run-fast' });
      setSaved(true);
      app.refresh();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const active = run.status === 'running' || run.status === 'paused';

  // ---------- Během běhu ----------
  if (active || run.status === 'done') {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <View style={{ flex: 1 }}>
          <GameMap
            spots={route ? route.stops.map((s) => s.spot) : SPOTS}
            initialCenter={pos ?? route?.stops[0].spot ?? { lat: 49.8, lon: 15.5 }}
            position={pos}
            heading={app.compass.heading}
            avatar={app.avatar}
            follow={run.status === 'running'}
            onFollowChange={() => {}}
            selectedId={null}
            visitedIds={reached}
            onSelect={() => {}}
            flyTo={null}
            track={track}
            routeLine={routeLine}
          />
        </View>
        <View style={[styles.panel, { paddingBottom: 14 }]}>
          <View style={styles.bigRow}>
            <Stat value={(run.distance / 1000).toFixed(2).replace('.', ',')} label="km" big />
            <Stat value={formatDuration(run.elapsed)} label="čas" big />
          </View>
          <View style={styles.bigRow}>
            <Stat value={formatPace(avgPace)} label="průměrné tempo /km" />
            <Stat value={run.speed != null && run.status === 'running' ? (run.speed * 3.6).toFixed(1).replace('.', ',') : '–'} label="rychlost km/h" />
            <Stat value={String(run.splits.length)} label="celé km" />
          </View>
          {route && (
            <View style={styles.stops}>
              {route.stops.map((s, i) => (
                <View key={s.spot.id} style={styles.stop}>
                  <Icon name={reached.has(s.spot.id) ? 'check-circle' : 'numeric-' + (i + 1) + '-circle-outline'} size={20} color={reached.has(s.spot.id) ? colors.gold : colors.muted} />
                  <Text style={styles.stopText} numberOfLines={1}>
                    {s.spot.name} · {s.task}
                  </Text>
                </View>
              ))}
            </View>
          )}
          {run.status === 'done' ? (
            <>
              {run.splits.length > 0 && (
                <Muted style={{ marginTop: 6 }}>Mezičasy: {run.splits.map((s, i) => `${i + 1}. km ${formatPace(s)}`).join(' · ')}</Muted>
              )}
              {route && <Muted style={{ marginTop: 6 }}>{routeDone ? 'Okruh kompletní, čas se zapíše do žebříčku.' : `Okruh nedokončen (${reached.size}/${route.stops.length} zastávek).`}</Muted>}
              <View style={styles.btnRow}>
                {!saved ? (
                  <Button title="Uložit běh" icon="content-save" onPress={save} loading={saving} disabled={run.distance < 50} style={{ flex: 1 }} />
                ) : (
                  <Button title="Nový běh" icon="restart" onPress={() => { run.reset(); setSaved(false); }} style={{ flex: 1 }} />
                )}
                {Platform.OS === 'web' && run.points.length > 1 && (
                  <Button title="GPX" icon="download" variant="secondary" onPress={() => downloadGpx(run.points, route ? 'Okruh mezi hřišti' : 'Běh')} />
                )}
              </View>
              {!saved && <Button title="Zahodit" variant="ghost" small onPress={run.reset} style={{ marginTop: 8 }} />}
              <ErrorText>{error}</ErrorText>
              <Muted style={{ marginTop: 6, fontSize: 12 }}>GPX soubor nahraješ do Stravy (Nahrát aktivitu → Soubor), Garmin Connect i jiných aplikací.</Muted>
            </>
          ) : (
            <View style={styles.btnRow}>
              {run.status === 'running' ? (
                <Button title="Pauza" icon="pause" variant="secondary" onPress={run.pause} style={{ flex: 1 }} />
              ) : (
                <Button title="Pokračovat" icon="play" onPress={run.resume} style={{ flex: 1 }} />
              )}
              <Button title="Dokončit" icon="flag-checkered" variant="danger" onPress={run.finish} style={{ flex: 1 }} />
            </View>
          )}
        </View>
      </View>
    );
  }

  // ---------- Před během ----------
  const totalKm = app.activity.runs.reduce((s, r) => s + r.distanceM, 0) / 1000;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, paddingTop: insets.top + 16, paddingBottom: 40 }}>
      <Text style={styles.title}>Běh</Text>
      <Muted>Zapni záznam, běž mezi hřišti a sbírej body. Celkem jsi uběhl {totalKm.toFixed(1).replace('.', ',')} km.</Muted>

      <Card style={styles.startCard}>
        {route ? (
          <>
            <Text style={styles.cardLabel}>Vybraný okruh</Text>
            <Text style={styles.cardTitle}>
              {route.stops.length} hřiště · {formatDistance(route.lengthM)}
            </Text>
            {route.stops.map((s, i) => (
              <Text key={s.spot.id} style={styles.routeStop}>
                {i + 1}. {s.spot.name} – {s.task}
              </Text>
            ))}
            {(() => {
              const board = leaderboard(routeResults, route.stops[0].spot.id, routeChallenge(route));
              return board.length > 0 ? (
                <Muted style={{ marginTop: 8 }}>
                  Rekord měsíce: {board[0].nickname} · {formatValue(routeChallenge(route), board[0].value)}
                </Muted>
              ) : (
                <Muted style={{ marginTop: 8 }}>Okruh zatím nikdo neběžel. Nastav rekord!</Muted>
              );
            })()}
            <Button title="Zrušit okruh" variant="ghost" small onPress={() => setRoute(null)} style={{ marginTop: 10, alignSelf: 'flex-start' }} />
          </>
        ) : (
          <>
            <Text style={styles.cardTitle}>Volný běh</Text>
            <Muted>Měří vzdálenost, čas, tempo a rychlost. Nebo si níž vyber okruh mezi hřišti.</Muted>
          </>
        )}
        <Pressable onPress={start} style={styles.startBtn} accessibilityRole="button" accessibilityLabel="Start běhu">
          <Icon name="play" size={40} color={colors.accentText} />
          <Text style={styles.startText}>START</Text>
        </Pressable>
        <ErrorText>{run.error}</ErrorText>
        <View style={styles.voiceRow}>
          <Icon name="headphones" size={20} color={colors.muted} />
          <Text style={styles.voiceText}>Hlasové hlášení každý kilometr (i do sluchátek)</Text>
          <Switch value={voice} onValueChange={setVoice} trackColor={{ true: colors.accent, false: colors.border }} thumbColor="#ffffff" {...({ activeThumbColor: '#ffffff' } as object)} />
        </View>
      </Card>

      <SectionTitle>Okruhy mezi hřišti v okolí</SectionTitle>
      {!pos ? (
        <Muted>Povol polohu a ukážeme ti okruhy poblíž.</Muted>
      ) : routes.length === 0 ? (
        <Muted>V okolí nejsou hřiště dost blízko sebe na okruh.</Muted>
      ) : (
        routes.map((r) => (
          <Pressable key={r.id} onPress={() => setRoute(r)} style={[styles.routeRow, route?.id === r.id && { borderColor: colors.accent }]} accessibilityRole="button">
            <View style={styles.routeIcon}>
              <Icon name="map-marker-path" size={22} color={colors.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.routeTitle}>
                {r.stops.length} hřiště · {formatDistance(r.lengthM)} · +{XP.route} XP
              </Text>
              <Muted numberOfLines={2}>{r.stops.map((s) => s.spot.name).join(' → ')}</Muted>
              <Muted style={{ fontSize: 12 }}>Start {formatDistance(distanceM(pos, r.stops[0].spot))} od tebe</Muted>
            </View>
          </Pressable>
        ))
      )}

      <SectionTitle>Poslední běhy</SectionTitle>
      {app.activity.runs.length === 0 ? (
        <Muted>Zatím žádný běh. První kilometr je nejtěžší!</Muted>
      ) : (
        app.activity.runs.slice(0, 10).map((r) => (
          <View key={r.id} style={styles.runRow}>
            <Icon name={r.routeId ? 'map-marker-path' : 'run'} size={22} color={colors.accent} />
            <View style={{ flex: 1 }}>
              <Text style={styles.routeTitle}>
                {(r.distanceM / 1000).toFixed(2).replace('.', ',')} km · {formatDuration(r.durationS)}
              </Text>
              <Muted>
                {new Date(r.at).toLocaleDateString('cs-CZ')} · tempo {formatPace(r.distanceM > 0 ? r.durationS / (r.distanceM / 1000) : null)} /km
              </Muted>
            </View>
          </View>
        ))
      )}

      <SectionTitle>Hodinky a sluchátka</SectionTitle>
      <Card style={{ gap: 8 }}>
        <Muted>• Sluchátka: hlasová hlášení uslyšíš v připojených sluchátkách, hudba hraje dál.</Muted>
        <Muted>• Strava, Garmin, Apple Zdraví: po běhu stáhni GPX a nahraj ho tam.</Muted>
        <Muted>• Přímé propojení s hodinkami přijde s aplikací v App Store a Google Play.</Muted>
        <Muted>• Ve webové verzi nech displej zapnutý, jinak telefon přestane zaznamenávat polohu.</Muted>
      </Card>
    </ScrollView>
  );
}

function Stat({ value, label, big }: { value: string; label: string; big?: boolean }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Text style={[styles.statValue, big && styles.statBig]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 30, fontWeight: '900', marginBottom: 2 },
  startCard: { marginTop: 16, alignItems: 'stretch' },
  cardLabel: { color: colors.accent, fontSize: 12, fontWeight: '800' },
  cardTitle: { color: colors.text, fontSize: 18, fontWeight: '900', marginBottom: 4 },
  routeStop: { color: colors.text, fontSize: 14, marginTop: 4 },
  startBtn: {
    alignSelf: 'center',
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 20,
    ...shadow,
  },
  startText: { color: colors.accentText, fontWeight: '900', fontSize: 20 },
  voiceRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  voiceText: { color: colors.text, flex: 1, fontSize: 14 },
  routeRow: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 10,
  },
  routeIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center' },
  routeTitle: { color: colors.text, fontWeight: '800', fontSize: 15 },
  runRow: { flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
  panel: { backgroundColor: colors.card, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: 16, ...shadow },
  bigRow: { flexDirection: 'row', marginBottom: 10 },
  statValue: { color: colors.text, fontSize: 20, fontWeight: '900', fontVariant: ['tabular-nums'] },
  statBig: { fontSize: 38 },
  statLabel: { color: colors.muted, fontSize: 11, marginTop: 2 },
  stops: { gap: 4, marginBottom: 8 },
  stop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stopText: { color: colors.text, fontSize: 13, flex: 1 },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 10 },
});
