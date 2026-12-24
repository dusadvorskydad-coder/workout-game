// Pojmenování hřiště: barva, vzhled, lokalita nebo vlastní přezdívka.
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Header from '../components/Header';
import SpotThumb from '../components/SpotThumb';
import { Button, Chip, ErrorText, Muted } from '../components/ui';
import { setSpotName } from '../lib/backend';
import { SPOTS_BY_ID, useApp } from '../state';
import { colors, radius } from '../theme';

const COLORS = ['Žlutý', 'Modrý', 'Zelený', 'Červený', 'Oranžový', 'Černý', 'Šedý', 'Dřevěný', 'Nerezový'];
const LOOKS = ['velký', 'malý', 'nový', 'starý', 'stinný', 'pod lampou', 'na písku', 'na trávě'];

export default function RenameSpotScreen({ spotId }: { spotId: string }) {
  const app = useApp();
  const spot = SPOTS_BY_ID.get(spotId);
  const [name, setName] = useState(spot?.name ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Návrhy z lokality: „u řeky Labe“, „park Na Ostrově“, „ul. Hrabalova“…
  const places = useMemo(() => {
    const parts = (spot?.locality ?? '').split(' · ').filter(Boolean).map((p) => p.replace(/^ul\. /, '').replace(/^u školy \((.*)\)$/, 'u $1'));
    return [...new Set([...parts, spot?.city].filter(Boolean) as string[])].slice(0, 5);
  }, [spot]);

  if (!spot) return null;

  const addWord = (w: string, front = false) => {
    const base = name.trim();
    if (base.toLowerCase().includes(w.toLowerCase())) return;
    setName(front ? `${w} ${base.replace(/^Workout /, 'workout ')}` : `${base} ${w}`);
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await setSpotName(spot.id, name);
      app.renameSpot(spot.id, name.trim().replace(/\s+/g, ' '));
      app.toast('Hřiště pojmenováno', { icon: 'pencil' });
      app.back();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Pojmenovat hřiště" onBack={app.back} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <View style={styles.top}>
          <SpotThumb lat={spot.lat} lon={spot.lon} width={84} height={84} meters={55} style={{ borderRadius: 14 }} />
          <View style={{ flex: 1 }}>
            <Muted>Dej hřišti název, podle kterého ho lidi poznají: barva, jak vypadá, kde je. Platí název, který zvolí nejvíc hráčů.</Muted>
            {spot.originalName && <Muted style={{ fontSize: 12, marginTop: 4 }}>Původně: {spot.originalName}</Muted>}
          </View>
        </View>

        <TextInput
          value={name}
          onChangeText={setName}
          maxLength={60}
          placeholder="Např. Žlutý workout u Labe"
          placeholderTextColor={colors.muted}
          style={styles.input}
          accessibilityLabel="Název hřiště"
        />

        <Text style={styles.h}>Barva</Text>
        <View style={styles.row}>
          {COLORS.map((c) => (
            <Chip key={c} label={c} onPress={() => addWord(c, true)} />
          ))}
        </View>
        <Text style={styles.h}>Jak vypadá</Text>
        <View style={styles.row}>
          {LOOKS.map((c) => (
            <Chip key={c} label={c} onPress={() => addWord(c)} />
          ))}
        </View>
        {places.length > 0 && (
          <>
            <Text style={styles.h}>Kde je</Text>
            <View style={styles.row}>
              {places.map((c) => (
                <Chip key={c} label={c} onPress={() => addWord(c)} />
              ))}
            </View>
          </>
        )}

        {error && <ErrorText>{error}</ErrorText>}
        <Button title="Uložit název" icon="check" onPress={save} loading={saving} disabled={name.trim().length < 3} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  input: { backgroundColor: colors.card, color: colors.text, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: 14, fontSize: 18, fontWeight: '800' },
  h: { color: colors.text, fontWeight: '800', marginTop: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
