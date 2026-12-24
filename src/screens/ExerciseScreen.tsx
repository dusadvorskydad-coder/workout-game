import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Header from '../components/Header';
import { Card, Chip, Icon, Muted, SectionTitle } from '../components/ui';
import { EXERCISES } from '../data/exercises';
import { useApp } from '../state';
import { colors } from '../theme';

export default function ExerciseScreen({ exerciseId }: { exerciseId: string }) {
  const app = useApp();
  const ex = EXERCISES[exerciseId];
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title={ex.name} onBack={app.back} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <View style={styles.chips}>
          <Chip label={ex.level} icon="signal-cellular-2" color={colors.accent} />
          <Chip label={ex.dose} icon="repeat" color={colors.accent} />
          <Chip label={ex.muscles} icon="arm-flex" color={colors.accent} />
        </View>
        <SectionTitle>Jak na to</SectionTitle>
        <Card style={{ gap: 12 }}>
          {ex.steps.map((s, i) => (
            <View key={i} style={styles.step}>
              <View style={styles.num}>
                <Text style={styles.numText}>{i + 1}</Text>
              </View>
              <Text style={styles.stepText}>{s}</Text>
            </View>
          ))}
        </Card>
        <SectionTitle>Časté chyby</SectionTitle>
        <Card style={{ gap: 10 }}>
          {ex.mistakes.map((m, i) => (
            <View key={i} style={styles.step}>
              <Icon name="alert-circle-outline" size={20} color={colors.danger} />
              <Text style={styles.stepText}>{m}</Text>
            </View>
          ))}
        </Card>
        {ex.easier && (
          <>
            <SectionTitle>Lehčí varianta</SectionTitle>
            <Card style={styles.step}>
              <Icon name="stairs-down" size={20} color={colors.accent} />
              <Text style={styles.stepText}>{ex.easier}</Text>
            </Card>
          </>
        )}
        <Muted style={{ marginTop: 24 }}>Chceš techniku zkontrolovat a plán na míru? Mrkni do záložky Trenér.</Muted>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  step: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  num: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  numText: { color: colors.accentText, fontWeight: '900' },
  stepText: { color: colors.text, fontSize: 15, lineHeight: 22, flex: 1 },
});
