import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Header from '../components/Header';
import { Button, Chip, ErrorText, Muted } from '../components/ui';
import { createCustomChallenge } from '../lib/backend';
import { SPOTS_BY_ID, useApp } from '../state';
import { colors, radius } from '../theme';

export default function NewChallengeScreen({ spotId }: { spotId: string }) {
  const app = useApp();
  const spot = SPOTS_BY_ID.get(spotId)!;
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [kind, setKind] = useState<'reps' | 'time'>('reps');
  const [better, setBetter] = useState<'higher' | 'lower'>('higher');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await createCustomChallenge({ spotId, name, description, kind, better });
      app.toast('Výzva vytvořena', { icon: 'trophy' });
      app.back();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Nová výzva" onBack={app.back} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 8 }} keyboardShouldPersistTaps="handled">
        <Muted>Výzva bude na hřišti {spot.name} a uvidí ji všichni hráči.</Muted>
        <Text style={styles.label}>Název</Text>
        <TextInput value={name} onChangeText={setName} maxLength={60} placeholder="Např. 50 dřepů na čas" placeholderTextColor={colors.muted} style={styles.input} />
        <Text style={styles.label}>Pravidla (co řádek, to pravidlo)</Text>
        <TextInput
          value={description}
          onChangeText={setDescription}
          maxLength={1000}
          multiline
          placeholder={'Začínáš ve stoji.\nStopky běží do posledního opakování.'}
          placeholderTextColor={colors.muted}
          style={[styles.input, { minHeight: 110, textAlignVertical: 'top' }]}
        />
        <Text style={styles.label}>Co se měří</Text>
        <View style={styles.row}>
          <Chip label="Počet opakování" active={kind === 'reps'} onPress={() => { setKind('reps'); setBetter('higher'); }} />
          <Chip label="Čas" active={kind === 'time'} onPress={() => { setKind('time'); setBetter('lower'); }} />
        </View>
        <Text style={styles.label}>Lepší výsledek je</Text>
        <View style={styles.row}>
          <Chip label={kind === 'time' ? 'Delší čas (výdrž)' : 'Víc opakování'} active={better === 'higher'} onPress={() => setBetter('higher')} />
          <Chip label={kind === 'time' ? 'Kratší čas (rychlost)' : 'Méně opakování'} active={better === 'lower'} onPress={() => setBetter('lower')} />
        </View>
        <Button title="Vytvořit výzvu" icon="check" onPress={save} loading={saving} disabled={name.trim().length < 3} style={{ marginTop: 18 }} />
        <ErrorText>{error}</ErrorText>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { color: colors.text, fontWeight: '700', marginTop: 12 },
  input: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    color: colors.text,
    fontSize: 16,
    padding: 12,
  },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
});
