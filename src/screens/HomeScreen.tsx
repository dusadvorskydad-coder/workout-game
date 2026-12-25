import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import PlaceSwitch from '../components/PlaceSwitch';
import { Button, Icon, Muted, SectionTitle } from '../components/ui';
import type { HomePlan } from '../data/homePlans';
import { HOME_PLANS } from '../data/homePlans';
import { homeWorkoutXp, planById } from '../lib/home';
import { useApp } from '../state';
import { colors, radius } from '../theme';

const setsWord = (n: number) => (n === 1 ? 'série' : n >= 2 && n <= 4 ? 'série' : 'sérií');
const day = (d: string) => `${+d.slice(8)}. ${+d.slice(5, 7)}.`;

export default function HomeScreen() {
  const app = useApp();
  const insets = useSafeAreaInsets();
  const { home } = app;
  const activePlan = home.active ? planById(home, home.active.plan) : undefined;
  const logs = [...home.logs].sort((a, b) => b.start - a.start);

  const row = (p: HomePlan) => (
    <Pressable key={p.id} onPress={() => app.push({ name: 'homePlan', planId: p.id })} style={styles.plan} accessibilityRole="button" accessibilityLabel={`Trénink ${p.name}`}>
      <View style={{ flex: 1 }}>
        <Text style={styles.planName}>{p.name}</Text>
        <Muted>{p.sub}</Muted>
      </View>
      <Icon name="chevron-right" size={24} color={colors.muted} />
    </Pressable>
  );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, paddingTop: insets.top + 16, paddingBottom: 40 }}>
      <PlaceSwitch />
      <Text style={styles.title}>Cvičení doma</Text>
      <Muted>Krok za krokem, se stopkami a pauzami. Body se sčítají s těmi z hřišť.</Muted>

      {home.active && activePlan && (
        <View style={styles.active}>
          <Text style={styles.planName}>Máš rozdělaný trénink</Text>
          <Muted style={{ marginBottom: 12 }}>
            {activePlan.name} · {home.active.sets.length} {setsWord(home.active.sets.length)} hotovo
          </Muted>
          <Button title="Pokračovat" icon="play" onPress={() => app.push({ name: 'homeWorkout' })} />
        </View>
      )}

      {home.plans.length > 0 && (
        <>
          <SectionTitle>Moje tréninky</SectionTitle>
          {home.plans.map(row)}
        </>
      )}
      <SectionTitle>Pro každého</SectionTitle>
      {HOME_PLANS.map(row)}

      <Button
        title={home.plans.length ? 'Aktualizovat z mé aplikace' : 'Načíst tréninky z mé aplikace'}
        icon="import"
        variant="secondary"
        onPress={() => app.push({ name: 'homeImport' })}
        style={{ marginTop: 20 }}
      />

      <SectionTitle>Deník</SectionTitle>
      {logs.length === 0 && <Muted>Po prvním tréninku tu uvidíš, co a kdy jsi odcvičil.</Muted>}
      {logs.slice(0, 20).map((l) => (
        <View key={l.id} style={styles.log}>
          <Text style={styles.logDay}>{day(l.day)}</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.logName}>{l.name}</Text>
            <Muted style={{ fontSize: 13 }}>
              {l.sets.length} {setsWord(l.sets.length)}
              {l.end - l.start >= 60000 ? ` · ${Math.round((l.end - l.start) / 60000)} min` : ''}
            </Muted>
          </View>
          <Text style={styles.xp}>{homeWorkoutXp(l.sets.length)} XP</Text>
        </View>
      ))}
      {logs.length > 0 && <Muted style={{ marginTop: 10, fontSize: 13 }}>Do bodů se počítá nejlepší trénink z každého dne.</Muted>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 30, fontWeight: '900', marginBottom: 2 },
  active: { marginTop: 20, padding: 16, borderRadius: radius.md, backgroundColor: colors.card, borderWidth: 2, borderColor: colors.accent },
  plan: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.border },
  planName: { color: colors.text, fontSize: 18, fontWeight: '800' },
  log: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border },
  logDay: { color: colors.text, fontSize: 16, fontWeight: '800', width: 60 },
  logName: { color: colors.text, fontSize: 16, fontWeight: '700' },
  xp: { color: colors.xp, fontSize: 15, fontWeight: '800' },
});
