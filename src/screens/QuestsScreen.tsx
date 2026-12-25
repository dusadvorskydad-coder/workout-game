import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Header from '../components/Header';
import { Button, Icon, Muted, ProgressBar, SectionTitle } from '../components/ui';
import { EXERCISES } from '../data/exercises';
import { formatDistance } from '../lib/geo';
import { challengeName, GOAL } from '../lib/challenge';
import { pragueDay } from '../lib/game';
import { DIFFICULTIES } from '../lib/quests';
import { todaySummary } from '../lib/today';
import { useApp } from '../state';
import { colors, radius, alpha } from '../theme';

function formatProgress(value: number, target: number, unit: string) {
  if (unit === 'm') return `${(value / 1000).toFixed(1).replace('.', ',')} / ${target / 1000} km`;
  if (unit === 's') return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')} / ${target / 60}:00`;
  return `${Math.min(value, target)} / ${target}`;
}

export function DifficultyPicker() {
  const app = useApp();
  return (
    <View style={{ gap: 10 }}>
      {DIFFICULTIES.map((d) => (
        <Pressable
          key={d.id}
          onPress={() => app.setDifficulty(d.id)}
          style={[styles.diff, app.difficulty === d.id && { borderColor: colors.accent, backgroundColor: alpha(colors.accent, 0.08) }]}
          accessibilityRole="radio"
          accessibilityState={{ selected: app.difficulty === d.id }}
        >
          <Icon name={d.icon} size={28} color={app.difficulty === d.id ? colors.accent : colors.muted} />
          <View style={{ flex: 1 }}>
            <Text style={styles.diffTitle}>{d.label}</Text>
            <Muted>{d.description}</Muted>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

/** Označník stezky: číslo v kruhu, jako stanoviště na ceduli. */
function Marker({ children, filled, dim }: { children: ReactNode; filled?: boolean; dim?: boolean }) {
  return (
    <View style={[styles.marker, filled && styles.markerOn, dim && { borderColor: colors.border }]}>
      {typeof children === 'string' ? (
        <Text style={[styles.markerText, filled && { color: colors.accentText }, dim && { color: colors.muted }]}>{children}</Text>
      ) : (
        children
      )}
    </View>
  );
}

const czDate = () => {
  const t = new Intl.DateTimeFormat('cs-CZ', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Prague' }).format(new Date());
  return t[0].toUpperCase() + t.slice(1);
};

export default function QuestsScreen() {
  const app = useApp();
  const pos = app.location.coords;
  const nearest = app.byDistance?.[0] ?? null;
  const [changing, setChanging] = useState(false);
  const t = useMemo(() => todaySummary(app.activity, app.walks, app.questState, app.home, app.days, app.milestones), [app.activity, app.walks, app.questState, app.home, app.days, app.milestones]);
  const maxCount = Math.max(1, ...t.muscles.map((m) => m.count));
  const trained = t.muscles.some((m) => m.count > 0);
  const missing = trained ? t.muscles.find((m) => m.count === 0) : undefined;

  if (!app.difficulty) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <Header title="Denní úkoly" onBack={app.back} />
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
          <Text style={styles.big}>Jak moc chceš zabrat?</Text>
          <Muted style={{ marginBottom: 16 }}>Každý den dostaneš tři úkoly: jeden na hřišti, jeden v pohybu a jeden doma. Obtížnost můžeš kdykoli změnit.</Muted>
          <DifficultyPicker />
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Dnes" onBack={app.back} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        <Muted>{czDate()}</Muted>
        <View style={styles.sum}>
          <Text style={styles.sumXp}>
            {t.xp}
            <Text style={styles.sumUnit}> XP</Text>
          </Text>
          <View style={styles.sumSide}>
            <Text style={styles.sumLine}>{(t.distanceM / 1000).toFixed(1).replace('.', ',')} km v pohybu</Text>
            {t.homeSets > 0 && <Text style={styles.sumLine}>Série doma: {t.homeSets}</Text>}
            <Text style={styles.sumLine}>
              {t.results} {t.results === 1 ? 'výsledek' : t.results >= 2 && t.results <= 4 ? 'výsledky' : 'výsledků'}
            </Text>
          </View>
        </View>

        {/* Týden jako stezka: kde ses hýbal, tam je stanoviště vyplněné. */}
        <View style={styles.week}>
          <View style={styles.weekLine} />
          {t.week.map((d) => (
            <View key={d.day} style={styles.weekDay} accessibilityLabel={`${d.label}: ${d.active ? 'pohyb' : d.future ? 'teprve bude' : 'bez pohybu'}`}>
              <Marker filled={d.active} dim={!d.active && !d.today}>
                {d.active ? <Icon name="check-bold" size={16} color={colors.accentText} /> : ' '}
              </Marker>
              <Text style={[styles.weekLabel, d.today && { color: colors.text, fontWeight: '800' }]}>{d.today ? 'dnes' : d.label}</Text>
            </View>
          ))}
        </View>

        <Pressable onPress={() => app.push({ name: 'season' })} style={styles.season} accessibilityRole="button" accessibilityLabel="Sezónní výzva a kalendář">
          <Icon name="flag-checkered" size={26} color={colors.accent} />
          <View style={{ flex: 1, gap: 6 }}>
            <View style={styles.row}>
              <Text style={styles.title}>{app.challenge ? app.challenge.name : challengeName(pragueDay())}</Text>
              <Text style={styles.seasonCount}>{app.challenge?.status === 'done' ? 'hotovo' : app.challenge?.status === 'running' ? `${app.challenge.trainings.length} / ${GOAL}` : 'začít'}</Text>
            </View>
            <ProgressBar value={(app.challenge?.trainings.length ?? 0) / GOAL} height={6} />
          </View>
          <Icon name="chevron-right" size={24} color={colors.muted} />
        </Pressable>

        <SectionTitle right={<Muted>nové o půlnoci</Muted>}>Dnešní úkoly</SectionTitle>
        {app.quests.map((q, i) => {
          const step = q.unit === 's' ? 30 : q.target >= 50 ? 10 : 5;
          const last = i === app.quests.length - 1;
          return (
            <View key={q.id} style={styles.stop}>
              <View style={{ alignItems: 'center' }}>
                <Marker filled={q.done}>{q.done ? <Icon name="check-bold" size={16} color={colors.accentText} /> : String(i + 1)}</Marker>
                {!last && <View style={styles.stopLine} />}
              </View>
              <View style={{ flex: 1, paddingBottom: last ? 0 : 24 }}>
                <View style={styles.row}>
                  <Text style={[styles.title, q.claimed && { color: colors.muted }]}>{q.title}</Text>
                  <Text style={styles.xp}>+{q.xp} XP</Text>
                </View>
                <Muted style={{ marginBottom: 6 }}>{q.claimed ? 'Hotovo, body máš připsané' : formatProgress(q.progress, q.target, q.unit)}</Muted>
                {!q.claimed && <ProgressBar value={Math.min(1, q.progress / q.target)} height={6} />}
                {q.done && !q.claimed && (
                  <Button title={`Vyzvednout ${q.xp} XP`} small onPress={() => { app.claimQuest(q.id, q.xp); app.toast('Úkol splněný', { xp: q.xp, icon: 'check-bold' }); }} style={{ marginTop: 10 }} />
                )}
                {q.kind === 'home' && !q.done && (
                  <View style={[styles.row, { marginTop: 10 }]}>
                    <Button title={q.unit === 's' ? '+30 s' : `+${step}`} small variant="secondary" onPress={() => app.addHomeReps(q.id, step)} style={{ flex: 1 }} />
                    <Button title={q.unit === 's' ? '+1 min' : '+1'} small variant="secondary" onPress={() => app.addHomeReps(q.id, q.unit === 's' ? 60 : 1)} style={{ flex: 1 }} />
                    {q.homeExercise && <Button title="Návod" small variant="ghost" onPress={() => app.push({ name: 'exercise', exerciseId: q.homeExercise! })} />}
                  </View>
                )}
                {q.kind === 'run' && !q.done && <Button title="Spustit běh" small variant="secondary" onPress={() => app.goRun(null)} style={styles.stopBtn} />}
                {(q.kind === 'checkin' || q.kind === 'spots' || q.kind === 'result') && !q.done && (
                  <Button title="Vybrat hřiště" small variant="secondary" onPress={() => app.goSpots()} style={styles.stopBtn} />
                )}
              </View>
            </View>
          );
        })}

        <SectionTitle right={<Muted>tento týden</Muted>}>Co jsi procvičil</SectionTitle>
        {!trained ? (
          <Muted>Zacvič si doma nebo zapiš výsledek na hřišti a uvidíš tady, které partie jsi zatížil a která ti chybí.</Muted>
        ) : (
          <>
            {t.muscles.map((m) => (
              <View key={m.id} style={styles.muscle} accessibilityLabel={`${m.label}: ${m.count}×`}>
                <Text style={styles.muscleName}>{m.label}</Text>
                <View style={{ flex: 1 }}>
                  <ProgressBar value={m.count / maxCount} height={6} color={colors.xp} />
                </View>
                <Text style={styles.muscleCount}>{m.count}×</Text>
              </View>
            ))}
            {missing && (
              <Pressable onPress={() => app.push({ name: 'exercise', exerciseId: missing.exerciseId })} style={styles.tip} accessibilityRole="button">
                <Text style={styles.tipText}>
                  Chybí {missing.label.toLowerCase()}. Zkus {EXERCISES[missing.exerciseId].name.toLowerCase()}.
                </Text>
                <Icon name="chevron-right" size={22} />
              </Pressable>
            )}
          </>
        )}

        <SectionTitle>Obtížnost</SectionTitle>
        {changing ? (
          <DifficultyPicker />
        ) : (
          <View style={styles.row}>
            <Text style={[styles.title, { flex: 1 }]}>{DIFFICULTIES.find((d) => d.id === app.difficulty)?.label}</Text>
            <Button title="Změnit" small variant="secondary" onPress={() => setChanging(true)} />
          </View>
        )}
      </ScrollView>
      <View style={styles.foot}>
        <Button title="Doma" icon="home" variant="secondary" accessibilityLabel="Cvičit doma" onPress={app.goHomeTraining} />
        {nearest && pos && !app.walk && (
          <View style={{ flex: 1 }}>
          {nearest.d < 100 + (nearest.spot.radiusM ?? 0) ? (
            <Button title="Jsi u hřiště, otevřít" icon="map-marker-check" onPress={() => app.push({ name: 'spot', spotId: nearest.spot.id })} />
          ) : (
          <Button title={`Jdu na hřiště · ${formatDistance(nearest.d)}`} icon="walk" accessibilityLabel={`Jdu na hřiště ${nearest.spot.name}`} onPress={() => app.startWalk(nearest.spot.id, pos)} />
          )}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  big: { color: colors.text, fontSize: 26, fontWeight: '800', marginBottom: 6 },
  diff: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: radius.md, borderWidth: 2, borderColor: colors.border, backgroundColor: colors.card },
  diffTitle: { color: colors.text, fontSize: 18, fontWeight: '800' },
  sum: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 },
  sumXp: { color: colors.text, fontSize: 64, lineHeight: 72, fontWeight: '800', fontVariant: ['tabular-nums'] },
  sumUnit: { fontSize: 24, fontWeight: '700', color: colors.muted },
  sumSide: { paddingBottom: 10, alignItems: 'flex-end' },
  sumLine: { color: colors.text, fontSize: 16, lineHeight: 24, fontWeight: '600' },
  week: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
  weekLine: { position: 'absolute', left: 16, right: 16, top: 15, borderTopWidth: 2, borderStyle: 'dashed', borderColor: colors.accent },
  weekDay: { alignItems: 'center', gap: 4, width: 36 },
  weekLabel: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  season: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 22, padding: 14, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  seasonCount: { color: colors.accent, fontSize: 16, fontWeight: '800' },
  marker: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, borderColor: colors.accent, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  markerOn: { backgroundColor: colors.accent },
  markerText: { color: colors.accent, fontWeight: '800', fontSize: 16 },
  stop: { flexDirection: 'row', gap: 12 },
  stopLine: { flex: 1, borderLeftWidth: 2, borderStyle: 'dashed', borderColor: colors.accent },
  stopBtn: { marginTop: 10, alignSelf: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { color: colors.text, fontSize: 17, lineHeight: 24, fontWeight: '700', flexShrink: 1, flexGrow: 1 },
  xp: { color: colors.xp, fontWeight: '800', fontSize: 15 },
  muscle: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 32 },
  muscleName: { color: colors.text, fontSize: 15, fontWeight: '600', width: 88 },
  muscleCount: { color: colors.muted, fontSize: 15, width: 28, textAlign: 'right', fontVariant: ['tabular-nums'] },
  tip: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, marginTop: 8, paddingHorizontal: 12, borderRadius: radius.md, backgroundColor: colors.cardAlt },
  tipText: { color: colors.text, fontSize: 15, fontWeight: '600', flex: 1 },
  foot: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.bg },
});
