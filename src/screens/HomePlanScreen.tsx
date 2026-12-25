import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import ExerciseFigure from '../components/ExerciseFigure';
import Header from '../components/Header';
import { Button, Muted } from '../components/ui';
import { unlockSound } from '../lib/beep';
import { planById } from '../lib/home';
import { useApp } from '../state';
import { colors, radius } from '../theme';

export default function HomePlanScreen({ planId }: { planId: string }) {
  const app = useApp();
  const plan = planById(app.home, planId);
  if (!plan) return <Header title="Trénink" onBack={app.back} />;
  const running = app.home.active;
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title={plan.name} onBack={app.back} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        <Muted style={{ marginBottom: 8 }}>{plan.sub}</Muted>
        {plan.ex.map((e) => (
          <View key={e.c} style={styles.ex}>
            {e.fig ? <ExerciseFigure id={e.fig} size={104} /> : <View style={styles.noFig}><Text style={styles.code}>{e.c}</Text></View>}
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{e.name}</Text>
              <Text style={styles.sets}>
                {e.sets} × {e.reps.replace('×', '')}
                {e.weight ? ` · ${e.weight}` : ''}
              </Text>
              {(e.note || e.why) && <Muted>{e.note ?? e.why}</Muted>}
              {e.video && <Button title="Video" icon="play" small variant="ghost" onPress={() => Linking.openURL(e.video!)} style={{ alignSelf: 'flex-start', marginTop: 8 }} accessibilityLabel={`Video: ${e.name}`} />}
            </View>
          </View>
        ))}
      </ScrollView>
      <View style={styles.foot}>
        <Button
          title={running ? 'Pokračovat v rozdělaném tréninku' : 'Spustit trénink'}
          icon="play"
          onPress={() => {
            unlockSound();
            if (!running) app.startHome(plan.id);
            app.push({ name: 'homeWorkout' });
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ex: { flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.border },
  noFig: { width: 104, height: 72, borderRadius: radius.md, backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center' },
  code: { color: colors.muted, fontSize: 24, fontWeight: '800' },
  name: { color: colors.text, fontSize: 17, fontWeight: '800' },
  sets: { color: colors.accent, fontSize: 15, fontWeight: '800', marginVertical: 2 },
  foot: { paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.bg },
});
