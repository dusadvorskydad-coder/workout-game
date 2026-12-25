import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import AvatarView from '../components/AvatarView';
import Header from '../components/Header';
import Stopwatch from '../components/Stopwatch';
import { Button, Card, Chip, ErrorText, Icon, Muted, SectionTitle } from '../components/ui';
import { CHALLENGES } from '../data/challenges';
import { EXERCISES } from '../data/exercises';
import { loadCustomChallenges, loadSpotResults, loadVideos, submitResult } from '../lib/backend';
import { VideoPlayer, VideoStrip, VideoUpload } from '../components/Videos';
import type { Video } from '../types';
import { XP } from '../lib/game';
import { isAtSpot } from '../lib/geo';
import { daysLeftInSeason, formatValue, leaderboard, seasonLabel } from '../lib/season';
import { SPOTS_BY_ID, useApp } from '../state';
import { colors, radius } from '../theme';
import type { Challenge, Result } from '../types';

export default function ChallengeScreen({ spotId, challengeId }: { spotId: string; challengeId: string }) {
  const app = useApp();
  const spot = SPOTS_BY_ID.get(spotId)!;
  const [challenge, setChallenge] = useState<(Challenge & { creator?: string }) | null>(CHALLENGES.find((c) => c.id === challengeId) ?? null);
  const [results, setResults] = useState<Result[]>([]);
  const [timeMs, setTimeMs] = useState<number | null>(null);
  const [reps, setReps] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!challenge) loadCustomChallenges(spotId).then((list) => setChallenge(list.find((c) => c.id === challengeId) ?? null));
    // Výsledky ostatních se dotahují, dokud je výzva otevřená.
    const load = () => loadSpotResults(spotId).then(setResults).catch(() => {});
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [spotId, challengeId]);

  const [videos, setVideos] = useState<Video[]>([]);
  const [lastSaved, setLastSaved] = useState<Result | null>(null);
  const [playing, setPlaying] = useState<Video | null>(null);
  useEffect(() => {
    loadVideos(spotId, challengeId).then(setVideos).catch(() => {});
  }, [spotId, challengeId]);
  const videoOf = (resultId: string) => videos.find((v) => v.resultId === resultId);

  if (!challenge) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <Header title="Výzva" onBack={app.back} />
        <Muted style={{ padding: 16 }}>Načítám…</Muted>
      </View>
    );
  }


  const now = new Date();
  const board = leaderboard(results, spot.id, challenge, now);
  const here = isAtSpot(app.location.coords, spot);
  const value = challenge.kind === 'time' ? timeMs : reps;
  const canSave = value != null && value > 0 && !saving;

  const save = async () => {
    if (!canSave || value == null) return;
    setSaving(true);
    setError(null);
    try {
      const saved = await submitResult({ spotId: spot.id, challengeId: challenge.id, value, verified: here });
      setResults((r) => [...r, saved]);
      setLastSaved(saved);
      const rank = leaderboard([...results, saved], spot.id, challenge, now).findIndex((r) => r.id === saved.id);
      app.toast(rank === 0 ? 'Jsi první v žebříčku!' : rank > 0 ? `Uloženo, jsi ${rank + 1}.` : 'Uloženo', {
        xp: here ? XP.result : undefined,
        icon: 'trophy',
      });
      setReps(0);
      setTimeMs(null);
      setAttempt((a) => a + 1);
      app.refresh();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title={challenge.name} onBack={app.back} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <Muted>
          {spot.name} · {challenge.summary}
        </Muted>
        {challenge.creator && <Chip label={`Výzva od člena ${challenge.creator}`} icon="account-star" color={colors.gold} />}

        <Card style={styles.attempt}>
          {challenge.kind === 'time' ? (
            <Stopwatch key={attempt} onChange={setTimeMs} />
          ) : (
            <View style={{ alignItems: 'center' }}>
              <Text style={styles.counterLabel}>Počet opakování</Text>
              <View style={styles.counterRow}>
                <Pressable onPress={() => setReps((r) => Math.max(0, r - 1))} style={styles.minus} accessibilityRole="button" accessibilityLabel="Ubrat">
                  <Icon name="minus" size={28} />
                </Pressable>
                <Pressable
                  onPress={() => setReps((r) => Math.min(9999, r + 1))}
                  style={styles.tap}
                  accessibilityRole="button"
                  accessibilityLabel={`Přidat opakování, teď ${reps}`}
                >
                  <Text style={styles.tapValue}>{reps}</Text>
                  <Text style={styles.tapHint}>klepni za každé</Text>
                </Pressable>
                <Pressable onPress={() => setReps((r) => Math.min(9999, r + 5))} style={styles.minus} accessibilityRole="button" accessibilityLabel="Přidat pět">
                  <Text style={styles.plus5}>+5</Text>
                </Pressable>
              </View>
            </View>
          )}
          <View style={[styles.verify, { borderColor: here ? colors.accent : colors.border }]}>
            <Icon name={here ? 'map-marker-check' : 'map-marker-off'} size={18} color={here ? colors.accent : colors.muted} />
            <Text style={styles.verifyText}>
              {here ? `Jsi na hřišti: výsledek bude ověřený (+${XP.result} XP).` : 'Nejsi na hřišti: výsledek se uloží jako neověřený a bez bodů.'}
            </Text>
          </View>
          <Button title="Uložit výsledek" icon="content-save" onPress={save} disabled={!canSave} loading={saving} style={{ marginTop: 14 }} />
          <ErrorText>{error}</ErrorText>
          {lastSaved && !videoOf(lastSaved.id) && (
            <View style={styles.proof}>
              <Text style={styles.proofTitle}>Přidej video jako důkaz</Text>
              <Muted style={{ marginBottom: 8, fontSize: 12 }}>
                Výsledek {formatValue(challenge, lastSaved.value)} bude mít v žebříčku tlačítko pro přehrání, ať ostatní vidí, že je poctivý.
              </Muted>
              <VideoUpload
                spotId={spot.id}
                challengeId={challenge.id}
                resultId={lastSaved.id}
                titles={['Natočit', 'Z galerie']}
                onDone={(v) => {
                  setVideos((all) => [v, ...all]);
                  setLastSaved(null);
                  app.toast('Video přidáno k výsledku', { icon: 'video' });
                }}
              />
            </View>
          )}
        </Card>

        <SectionTitle right={<Muted>{daysLeftInSeason(now)} dní do konce</Muted>}>Žebříček · {seasonLabel(now)}</SectionTitle>
        {board.length === 0 ? (
          <Muted>Zatím tu nikdo nic nezapsal. Buď první a získej korunu!</Muted>
        ) : (
          board.slice(0, 20).map((r, i) => {
            const me = r.userId === app.profile?.id;
            return (
              <View key={r.id} style={[styles.rank, me && { borderColor: colors.accent }]}>
                <Text style={[styles.rankNo, i === 0 && { color: colors.gold }]}>{`${i + 1}.`}</Text>
                {me && <AvatarView avatar={app.avatar} size={28} />}
                <Text style={styles.rankName} numberOfLines={1}>
                  {r.nickname}
                  {me ? ' (ty)' : ''}
                </Text>
                {r.verified && <Icon name="check-decagram" size={16} color={colors.accent} />}
                {videoOf(r.id) && (
                  <Pressable onPress={() => setPlaying(videoOf(r.id)!)} style={styles.playBtn} accessibilityRole="button" accessibilityLabel={`Přehrát video výsledku ${r.nickname}`}>
                    <Icon name="play" size={16} color={colors.accentText} />
                  </Pressable>
                )}
                <Text style={styles.rankValue}>{formatValue(challenge, r.value)}</Text>
              </View>
            );
          })
        )}
        <Muted style={{ marginTop: 8, fontSize: 12 }}>Vítěz měsíce na každém hřišti dostane odměnu. Ověřené výsledky mají značku ověření.</Muted>

        <VideoPlayer video={playing} onClose={() => setPlaying(null)} />
        {videos.length > 0 && (
          <>
            <SectionTitle>Videa z výzvy</SectionTitle>
            <VideoStrip videos={videos} />
          </>
        )}

        <SectionTitle>Pravidla</SectionTitle>
        <Card style={{ gap: 8 }}>
          {challenge.rules.map((rule, i) => (
            <Text key={i} style={styles.rule}>
              • {rule}
            </Text>
          ))}
        </Card>

        {challenge.exercises.length > 0 && (
          <>
            <SectionTitle>Technika</SectionTitle>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {challenge.exercises.map((id) => (
                <Chip key={id} label={EXERCISES[id]?.name ?? id} icon="play-circle-outline" color={colors.accent} onPress={() => app.push({ name: 'exercise', exerciseId: id })} />
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  proof: { marginTop: 14, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: colors.accent, backgroundColor: colors.bg },
  proofTitle: { color: colors.text, fontWeight: '900', fontSize: 15, marginBottom: 2 },
  playBtn: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  attempt: { marginTop: 14, paddingVertical: 22 },
  counterLabel: { color: colors.muted, fontSize: 13, marginBottom: 10 },
  counterRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  minus: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center' },
  plus5: { color: colors.text, fontSize: 18, fontWeight: '800' },
  tap: { width: 150, height: 150, borderRadius: 75, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  tapValue: { color: colors.accentText, fontSize: 56, fontWeight: '900', fontVariant: ['tabular-nums'] },
  tapHint: { color: colors.accentText, fontSize: 11, fontWeight: '700' },
  verify: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: radius.sm, padding: 10, marginTop: 18 },
  verifyText: { color: colors.text, fontSize: 13, flex: 1 },
  rank: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.card,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    marginBottom: 6,
  },
  rankNo: { color: colors.muted, width: 30, fontWeight: '900', fontSize: 16 },
  rankName: { color: colors.text, flex: 1, fontSize: 15, fontWeight: '600' },
  rankValue: { color: colors.text, fontWeight: '900', fontSize: 16, fontVariant: ['tabular-nums'] },
  rule: { color: colors.text, fontSize: 15, lineHeight: 22 },
});
