import { useCallback, useEffect, useMemo, useState } from 'react';
import { Image, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Header from '../components/Header';
import SpotThumb from '../components/SpotThumb';
import { VideoStrip, VideoUpload } from '../components/Videos';
import { placeLine } from '../components/SpotCard';
import { Button, Card, Chip, ErrorText, Icon, Muted, SectionTitle, Stars } from '../components/ui';
import { challengesFor } from '../data/challenges';
import { BODYWEIGHT, EXERCISES, equipmentInfo } from '../data/exercises';
import {
  checkIn,
  isOnline,
  isPremium,
  loadCustomChallenges,
  loadPhotos,
  loadRating,
  loadSpotResults,
  rateSpot,
  reportPhoto,
  uploadPhoto,
  loadVideos,
  type SpotRating,
} from '../lib/backend';
import { XP, pragueDay } from '../lib/game';
import { distanceM, formatDistance, formatWalk, isApple, isAtSpot, openNavigation } from '../lib/geo';
import { pickPhoto } from '../lib/photos';
import { nearbyRoutes } from '../lib/routes';
import { daysLeftInSeason, formatValue, leaderboard, seasonLabel } from '../lib/season';
import { SPOTS_BY_ID, useApp } from '../state';
import { colors, radius, alpha } from '../theme';
import type { Photo, Result, Video } from '../types';

export default function SpotScreen({ spotId }: { spotId: string }) {
  const app = useApp();
  const spot = SPOTS_BY_ID.get(spotId)!;
  const pos = app.location.coords;
  const distance = pos ? distanceM(pos, spot) : null;
  const atSpot = isAtSpot(pos, spot);
  const today = pragueDay();
  const checkedIn = app.activity.checkins.some((c) => c.spotId === spot.id && c.day === today);
  const firstVisit = !app.visitedIds.has(spot.id);

  const [results, setResults] = useState<Result[]>([]);
  const [rating, setRating] = useState<SpotRating | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [custom, setCustom] = useState<Awaited<ReturnType<typeof loadCustomChallenges>>>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    loadSpotResults(spot.id).then(setResults).catch(() => {});
    loadRating(spot.id).then(setRating).catch(() => {});
    loadPhotos(spot.id).then(setPhotos).catch(() => {});
    loadCustomChallenges(spot.id).then(setCustom).catch(() => {});
  }, [spot.id]);
  useEffect(load, [load, app.activity]);

  const challenges = useMemo(() => [...challengesFor(spot.equipment), ...custom], [spot.equipment, custom]);
  const route = useMemo(() => nearbyRoutes([...SPOTS_BY_ID.values()], spot, 10, 1)[0] ?? null, [spot]);
  const now = new Date();

  const doCheckIn = async () => {
    setBusy('checkin');
    setError(null);
    try {
      const ok = await checkIn(spot.id);
      if (ok)
        app.toast(firstVisit ? 'Nové hřiště objeveno!' : 'Check-in hotový', {
          xp: XP.checkIn + (firstVisit ? XP.firstVisit : 0),
          icon: 'map-marker-check',
        });
      await app.refresh();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  };

  const doRate = async (stars: number) => {
    const wasRated = rating?.mine != null;
    setRating((r) => (r ? { ...r, mine: stars } : r));
    try {
      await rateSpot(spot.id, stars);
      if (!wasRated) app.toast('Díky za hodnocení', { xp: XP.rating, icon: 'star' });
      app.refresh();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const addPhoto = async (camera: boolean) => {
    setError(null);
    try {
      const uri = await pickPhoto(camera);
      if (!uri) return;
      setBusy('photo');
      const photo = await uploadPhoto(spot.id, uri);
      setPhotos((p) => [photo, ...p]);
      app.toast('Fotka přidána', { xp: XP.photo, icon: 'camera' });
      app.refresh();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  };

  const report = async (photo: Photo) => {
    try {
      await reportPhoto(photo.id);
      setPhotos((p) => p.filter((x) => x.id !== photo.id));
      app.toast('Fotka nahlášena, díky');
    } catch (e: any) {
      setError(e.message);
    }
  };

  const a = spot.amenities;
  const hero = photos[0];
  const [videos, setVideos] = useState<Video[]>([]);
  useEffect(() => {
    loadVideos(spot.id).then(setVideos).catch(() => {});
  }, [spot.id]);
  const { width } = useWindowDimensions();

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header onBack={app.back} transparent />
      <ScrollView contentContainerStyle={{ paddingBottom: 48 }}>
        <View style={styles.hero}>
          {hero ? (
            <Image source={{ uri: hero.url }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityLabel="Fotka hřiště" />
          ) : (
            <SpotThumb lat={spot.lat} lon={spot.lon} width={width} height={260} meters={80} label={false} style={StyleSheet.absoluteFill} />
          )}
          <View style={[styles.heroShade, !hero && { backgroundColor: 'transparent', top: '50%', backgroundImage: 'linear-gradient(transparent, rgba(0,0,0,0.7))' } as any]} pointerEvents="none" />
          <View style={styles.heroText}>
            <Pressable onPress={() => app.push({ name: 'renameSpot', spotId: spot.id })} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }} accessibilityRole="button" accessibilityLabel="Pojmenovat hřiště">
              <Text style={[styles.name, { flexShrink: 1 }]}>{spot.name}</Text>
              <Icon name="pencil" size={18} color="#fff" />
            </Pressable>
            <Text style={styles.place}>{placeLine(spot)}</Text>
            {spot.locality ? <Text style={[styles.place, { opacity: 0.9 }]}>{spot.locality}</Text> : null}
          </View>
        </View>

        <View style={styles.body}>
          <View style={styles.facts}>
            <Fact icon="walk" value={distance != null ? formatDistance(distance) : '–'} label={distance != null ? formatWalk(distance) : 'poloha neznámá'} />
            <Fact icon="dumbbell" value={String(spot.stationCount)} label={spot.stationCount === 1 ? 'prvek' : spot.stationCount < 5 ? 'prvky' : 'prvků'} />
            <Fact
              icon="star"
              value={rating?.average != null ? rating.average.toFixed(1).replace('.', ',') : '–'}
              label={rating?.count ? `${rating.count}× hodnoceno` : 'bez hodnocení'}
              color={colors.gold}
            />
          </View>

          <Card style={styles.checkin}>
            {checkedIn ? (
              <View style={styles.row}>
                <Icon name="check-decagram" size={28} color={colors.gold} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>Dnes už tu máš check-in</Text>
                  <Muted>Zapiš výsledek ve výzvě níž a posbírej další body.</Muted>
                </View>
              </View>
            ) : atSpot ? (
              <>
                <Text style={styles.cardTitle}>Jsi na hřišti!</Text>
                <Muted>
                  Udělej check-in a získej {XP.checkIn + (firstVisit ? XP.firstVisit : 0)} XP{firstVisit ? ' (bonus za nové hřiště)' : ''}.
                </Muted>
                <Button title="Check-in" icon="map-marker-check" onPress={doCheckIn} loading={busy === 'checkin'} style={{ marginTop: 12 }} />
              </>
            ) : (
              <View style={styles.row}>
                <Icon name="map-marker-distance" size={28} color={colors.muted} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>Check-in jde jen na místě</Text>
                  <Muted>
                    {distance != null ? `Jsi ${formatDistance(distance)} daleko. ` : 'Povol polohu. '}
                    Na hřišti dostaneš {XP.checkIn} XP{firstVisit ? ` + ${XP.firstVisit} za nové hřiště` : ''}.
                  </Muted>
                </View>
              </View>
            )}
            <ErrorText>{error}</ErrorText>
          </Card>

          <SectionTitle>Navigovat</SectionTitle>
          {app.location.coords && (
            <Button
              title="Jdu tam (trasa a body ve hře)"
              icon="walk"
              onPress={() => app.startWalk(spot.id, app.location.coords!)}
              style={{ marginBottom: 8 }}
            />
          )}
          <View style={styles.navRow}>
            <Button title="Mapy.com" icon="navigation-variant" variant="secondary" small onPress={() => openNavigation('mapy', spot)} style={{ flex: 1 }} />
            <Button title="Google" icon="google-maps" variant="secondary" small onPress={() => openNavigation('google', spot)} style={{ flex: 1 }} />
            {isApple() && <Button title="Apple" icon="apple" variant="secondary" small onPress={() => openNavigation('apple', spot)} style={{ flex: 1 }} />}
          </View>

          <SectionTitle>Stav hřiště</SectionTitle>
          <Card>
            <Stars value={rating?.average ?? null} size={22} />
            <Muted style={{ marginTop: 4 }}>{rating?.count ? `Průměr z ${rating.count} hodnocení` : 'Zatím nikdo nehodnotil'}</Muted>
            <View style={styles.divider} />
            <Text style={styles.label}>Tvoje hodnocení (0–5 hvězd)</Text>
            <Stars value={rating?.mine ?? null} size={32} onChange={doRate} />
            <Muted style={{ marginTop: 6 }}>Jak je hřiště udržované? Opakovaným klepnutím na stejnou hvězdu dáš 0.</Muted>
          </Card>

          <SectionTitle>V okolí hřiště</SectionTitle>
          <Card style={{ gap: 10 }}>
            <Amenity icon="water" color={colors.water} text={a.waterM != null ? `Pitná voda ${formatDistance(a.waterM)} od hřiště` : 'Pitná voda v okolí není známá'} off={a.waterM == null} />
            <Amenity icon="bench" text={a.benches > 0 ? `Lavičky (${a.benches})` : 'Lavičky nejsou známé'} off={a.benches === 0} />
            <Amenity icon="home-roof" text={a.shelter ? 'Přístřešek' : 'Bez přístřešku'} off={!a.shelter} />
            <Amenity icon="toilet" text={a.toilets ? 'Záchody poblíž' : 'Záchody nejsou známé'} off={!a.toilets} />
            <Amenity icon="lightbulb-on-outline" color={colors.gold} text={a.lit ? 'Osvětlení' : 'Osvětlení není známé'} off={!a.lit} />
          </Card>

          <SectionTitle>Vybavení a cviky</SectionTitle>
          {spot.equipment.length === 0 ? (
            <Card>
              <Muted>Přesné vybavení tohoto hřiště zatím neznáme. Tyhle cviky jdou všude:</Muted>
              <ExerciseChips ids={BODYWEIGHT} onOpen={(id) => app.push({ name: 'exercise', exerciseId: id })} />
            </Card>
          ) : (
            spot.equipment.map((e) => {
              const info = equipmentInfo(e);
              return (
                <Card key={e} style={{ marginBottom: 10 }}>
                  <View style={styles.row}>
                    <View style={styles.eqIcon}>
                      <Icon name={info.icon} size={22} color={colors.accent} />
                    </View>
                    <Text style={styles.cardTitle}>{info.label}</Text>
                  </View>
                  {info.exercises.length > 0 ? (
                    <ExerciseChips ids={info.exercises} onOpen={(id) => app.push({ name: 'exercise', exerciseId: id })} />
                  ) : (
                    <Muted style={{ marginTop: 6 }}>Kondiční stroj, cvič podle návodu na místě.</Muted>
                  )}
                </Card>
              );
            })
          )}

          <SectionTitle right={<Muted>{daysLeftInSeason(now)} dní do konce</Muted>}>Výzvy · {seasonLabel(now)}</SectionTitle>
          {challenges.map((c) => {
            const board = leaderboard(results, spot.id, c, now);
            const leader = board[0];
            const myRank = board.findIndex((r) => r.userId === app.profile?.id);
            return (
              <Pressable
                key={c.id}
                onPress={() => app.push({ name: 'challenge', spotId: spot.id, challengeId: c.id })}
                style={styles.challenge}
                accessibilityRole="button"
                accessibilityLabel={`Výzva ${c.name}`}
              >
                <View style={styles.trophy}>
                  <Icon name={c.kind === 'time' ? 'timer-outline' : 'trophy-outline'} size={22} color={colors.gold} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>{c.name}</Text>
                  {'creator' in c && <Text style={styles.creator}>Výzva od člena {(c as any).creator}</Text>}
                  <Muted>
                    {leader ? `1. ${leader.nickname} · ${formatValue(c, leader.value)}` : 'Zatím bez výsledku, buď první!'}
                    {myRank >= 0 ? ` · ty jsi ${myRank + 1}.` : ''}
                  </Muted>
                </View>
                <Icon name="chevron-right" size={22} color={colors.muted} />
              </Pressable>
            );
          })}

          {isPremium(app.profile) ? (
            <Button title="Vytvořit vlastní výzvu" icon="plus" variant="ghost" small onPress={() => app.push({ name: 'newChallenge', spotId: spot.id })} />
          ) : (
            <Muted style={{ fontSize: 12 }}>Vlastní výzvy můžou zakládat členové s předplatným (záložka Trenér).</Muted>
          )}

          {route && (
            <>
              <SectionTitle>Okruh odsud</SectionTitle>
              <Pressable onPress={() => app.goRun(route.id)} style={styles.challenge} accessibilityRole="button" accessibilityLabel="Běžet okruh odsud">
                <View style={styles.trophy}>
                  <Icon name="map-marker-path" size={22} color={colors.accent} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>
                    {route.stops.length} hřiště · {formatDistance(route.lengthM)}
                  </Text>
                  <Muted numberOfLines={2}>{route.stops.map((s) => s.spot.name).join(' → ')}</Muted>
                </View>
                <Icon name="run-fast" size={22} color={colors.accent} />
              </Pressable>
            </>
          )}

          <SectionTitle right={isOnline ? <Muted>+{XP.photo} XP</Muted> : undefined}>Fotky</SectionTitle>
          {photos.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
              {photos.map((p) => (
                <View key={p.id}>
                  <Image source={{ uri: p.url }} style={styles.photo} accessibilityLabel="Fotka hřiště" />
                  {p.userId !== app.profile?.id && p.userId !== 'me' && (
                    <Pressable onPress={() => report(p)} style={styles.flag} accessibilityRole="button" accessibilityLabel="Nahlásit nevhodnou fotku">
                      <Icon name="flag-outline" size={16} />
                    </Pressable>
                  )}
                </View>
              ))}
            </ScrollView>
          )}
            <View style={[styles.navRow, { marginTop: 10 }]}>
              <Button title="Vyfotit" icon="camera" variant="secondary" small onPress={() => addPhoto(true)} loading={busy === 'photo'} style={{ flex: 1 }} />
              <Button title="Z galerie" icon="image-plus" variant="secondary" small onPress={() => addPhoto(false)} disabled={busy === 'photo'} style={{ flex: 1 }} />
            </View>

          <Muted style={{ marginTop: 8, fontSize: 12 }}>
            {isOnline ? 'Fotky vidí všichni. Nefoť lidi, kteří o to nestojí.' : 'Server je teď nedostupný, fotky se ukládají jen do tvého telefonu.'}
          </Muted>

          <SectionTitle>Videa</SectionTitle>
          <Muted style={{ marginBottom: 8 }}>Ukaž, co se tu dá zacvičit: krátké video do 60 s.</Muted>
          <VideoStrip videos={videos} />
          <View style={{ marginTop: videos.length ? 10 : 0 }}>
            <VideoUpload
              spotId={spot.id}
              onDone={(v) => {
                setVideos((all) => [v, ...all]);
                app.toast('Video přidáno', { icon: 'video' });
              }}
            />
          </View>

          <Text style={styles.source}>
            Data o hřišti: © přispěvatelé{' '}
            <Text
              style={{ color: colors.accent }}
              onPress={() => {
                const url = `https://www.openstreetmap.org/#map=19/${spot.lat}/${spot.lon}`;
                if (Platform.OS === 'web') window.open(url, '_blank', 'noopener');
                else Linking.openURL(url);
              }}
            >
              OpenStreetMap
            </Text>
            . Letecký snímek: © ČÚZK. Chybí tu něco? Můžeš to doplnit v OpenStreetMap.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

function ExerciseChips({ ids, onOpen }: { ids: string[]; onOpen: (id: string) => void }) {
  return (
    <View style={styles.chips}>
      {ids
        .filter((id) => EXERCISES[id])
        .map((id) => (
          <Chip key={id} label={EXERCISES[id].name} icon="play-circle-outline" color={colors.accent} onPress={() => onOpen(id)} />
        ))}
    </View>
  );
}

function Fact({ icon, value, label, color = colors.accent }: { icon: string; value: string; label: string; color?: string }) {
  return (
    <View style={styles.fact}>
      <Icon name={icon} size={20} color={color} />
      <Text style={styles.factValue}>{value}</Text>
      <Text style={styles.factLabel} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

function Amenity({ icon, text, off, color = colors.text }: { icon: string; text: string; off?: boolean; color?: string }) {
  return (
    <View style={[styles.row, { opacity: off ? 0.45 : 1 }]}>
      <Icon name={icon} size={20} color={off ? colors.muted : color} />
      <Text style={{ color: colors.text, fontSize: 15 }}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { height: 260, backgroundColor: colors.card, justifyContent: 'flex-end' },
  heroPlaceholder: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.cardAlt },
  heroShade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.25)' },
  heroText: { padding: 16 },
  name: { color: '#fff', fontSize: 28, fontWeight: '900', textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 8 },
  place: { color: '#e8efe9', fontSize: 15, marginTop: 2 },
  body: { padding: 16 },
  facts: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  fact: { flex: 1, backgroundColor: colors.card, borderRadius: radius.md, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  factValue: { color: colors.text, fontSize: 18, fontWeight: '900', marginTop: 4 },
  factLabel: { color: colors.muted, fontSize: 11, marginTop: 2 },
  checkin: { borderColor: colors.accent },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardTitle: { color: colors.text, fontSize: 16, fontWeight: '800' },
  navRow: { flexDirection: 'row', gap: 8 },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 14 },
  label: { color: colors.text, fontWeight: '700', marginBottom: 6 },
  eqIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  challenge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  trophy: { width: 40, height: 40, borderRadius: 20, backgroundColor: alpha(colors.gold, 0.12), alignItems: 'center', justifyContent: 'center' },
  photo: { width: 220, height: 160, borderRadius: radius.md, backgroundColor: colors.card },
  flag: { position: 'absolute', right: 8, top: 8, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 14, padding: 5 },
  creator: { color: colors.gold, fontSize: 12, fontWeight: '700' },
  source: { color: colors.muted, fontSize: 12, marginTop: 28, lineHeight: 18 },
});
