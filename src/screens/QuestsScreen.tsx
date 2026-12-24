import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Header from '../components/Header';
import { Button, Card, Icon, Muted, ProgressBar, SectionTitle } from '../components/ui';
import { DIFFICULTIES } from '../lib/quests';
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

export default function QuestsScreen() {
  const app = useApp();
  const doneCount = app.quests.filter((q) => q.done).length;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Denní questy" onBack={app.back} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        {!app.difficulty ? (
          <>
            <Text style={styles.big}>Jakou obtížnost chceš?</Text>
            <Muted style={{ marginBottom: 16 }}>Každý den dostaneš 3 nové úkoly: jeden na hřišti, jeden běh a jeden doma. Obtížnost můžeš kdykoli změnit.</Muted>
            <DifficultyPicker />
          </>
        ) : (
          <>
            <Muted>
              Splněno {doneCount} ze {app.quests.length}. Nové úkoly o půlnoci.
            </Muted>
            {app.quests.map((q) => {
              const ratio = Math.min(1, q.progress / q.target);
              const step = q.unit === 's' ? 30 : q.target >= 50 ? 10 : 5;
              return (
                <Card key={q.id} style={[styles.quest, q.claimed && { opacity: 0.6 }]}>
                  <View style={styles.row}>
                    <View style={[styles.icon, q.done && { backgroundColor: colors.accent }]}>
                      <Icon name={q.done ? 'check-bold' : q.icon} size={22} color={q.done ? colors.accentText : colors.accent} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.title}>{q.title}</Text>
                      <Muted style={{ fontSize: 12 }}>{formatProgress(q.progress, q.target, q.unit)}</Muted>
                    </View>
                    <Text style={styles.xp}>+{q.xp} XP</Text>
                  </View>
                  <View style={{ marginTop: 10 }}>
                    <ProgressBar value={ratio} />
                  </View>
                  {q.done && !q.claimed && (
                    <Button title="Vyzvednout odměnu" icon="gift" small onPress={() => { app.claimQuest(q.id, q.xp); app.toast('Quest splněn!', { xp: q.xp, icon: 'star' }); }} style={{ marginTop: 12 }} />
                  )}
                  {q.kind === 'home' && !q.done && (
                    <View style={[styles.row, { marginTop: 12 }]}>
                      <Button title={q.unit === 's' ? '+30 s' : `+${step}`} small variant="secondary" onPress={() => app.addHomeReps(q.id, step)} style={{ flex: 1 }} />
                      <Button title={q.unit === 's' ? '+1 min' : '+1'} small variant="secondary" onPress={() => app.addHomeReps(q.id, q.unit === 's' ? 60 : 1)} style={{ flex: 1 }} />
                      {q.homeExercise && <Button title="Návod" icon="play-circle-outline" small variant="ghost" onPress={() => app.push({ name: 'exercise', exerciseId: q.homeExercise! })} />}
                    </View>
                  )}
                  {q.kind === 'run' && !q.done && <Button title="Spustit běh" icon="run-fast" small variant="ghost" onPress={() => app.goRun(null)} style={{ marginTop: 10, alignSelf: 'flex-start' }} />}
                  {(q.kind === 'checkin' || q.kind === 'spots' || q.kind === 'result') && !q.done && (
                    <Button title="Najít hřiště" icon="map-search" small variant="ghost" onPress={() => app.goTab('spots')} style={{ marginTop: 10, alignSelf: 'flex-start' }} />
                  )}
                </Card>
              );
            })}
            <SectionTitle>Obtížnost</SectionTitle>
            <DifficultyPicker />
            <Muted style={{ marginTop: 12, fontSize: 12 }}>
              Kroky (např. 10 000 denně) půjdou počítat v aplikaci z App Store a Google Play. Prohlížeč k počítadlu kroků v telefonu nemá přístup.
            </Muted>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  big: { color: colors.text, fontSize: 24, fontWeight: '900', marginBottom: 6 },
  diff: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: radius.md, borderWidth: 2, borderColor: colors.border, backgroundColor: colors.card },
  diffTitle: { color: colors.text, fontSize: 17, fontWeight: '800' },
  quest: { marginTop: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 16, fontWeight: '800' },
  xp: { color: colors.xp, fontWeight: '900' },
});
