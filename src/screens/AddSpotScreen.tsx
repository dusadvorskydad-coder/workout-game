import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Header from '../components/Header';
import { Button, Card, Chip, ErrorText, Icon, Muted } from '../components/ui';
import { EQUIPMENT } from '../data/exercises';
import { addUserSpot } from '../lib/backend';
import { distanceM, formatDistance } from '../lib/geo';
import { useApp } from '../state';
import { colors, radius } from '../theme';

// Jedno tlačítko pro každý druh nářadí (bez duplicitních názvů).
const KINDS = Object.entries(EQUIPMENT).filter(([key], i, all) => all.findIndex(([, v]) => v.label === EQUIPMENT[key].label) === i);
const MAX_ACCURACY = 50;

export default function AddSpotScreen() {
  const app = useApp();
  const pos = app.location.coords;
  const accuracy = pos?.accuracyM ?? null;
  const nearest = app.byDistance?.[0] ?? null;
  const [name, setName] = useState('');
  const [equipment, setEquipment] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const tooClose = nearest != null && nearest.d < 60;
  const city = nearest && nearest.d < 8000 ? nearest.spot.city : null;
  const accurate = accuracy == null || accuracy <= MAX_ACCURACY;
  const toggle = (k: string) => setEquipment((e) => (e.includes(k) ? e.filter((x) => x !== k) : [...e, k]));

  const save = async () => {
    if (!pos) return;
    setSaving(true);
    setError(null);
    try {
      const spot = await addUserSpot({ name, city, lat: pos.lat, lon: pos.lon, equipment, note });
      app.addSpots([spot]);
      app.toast('Hřiště přidáno, díky!', { icon: 'map-marker-plus' });
      app.back();
      app.push({ name: 'spot', spotId: spot.id });
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Přidat hřiště" onBack={app.back} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 8, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Muted>Chybí ti v mapě workoutové hřiště? Postav se doprostřed něj a zadej ho. Uvidí ho hned všichni hráči.</Muted>

        <Card style={styles.where}>
          <Icon name={pos && accurate ? 'crosshairs-gps' : 'crosshairs-question'} size={24} color={pos && accurate ? colors.accent : colors.gold} />
          <View style={{ flex: 1 }}>
            {pos ? (
              <>
                <Text style={styles.whereTitle}>
                  {pos.lat.toFixed(5)}, {pos.lon.toFixed(5)}
                </Text>
                <Muted>
                  {accuracy != null ? `Přesnost ±${Math.round(accuracy)} m` : 'Tvoje poloha'}
                  {city ? ` · ${city}` : ''}
                </Muted>
              </>
            ) : (
              <Text style={styles.whereTitle}>Čekám na polohu… povol ji v prohlížeči.</Text>
            )}
          </View>
        </Card>
        {!accurate && <Muted style={{ color: colors.gold }}>Poloha je zatím nepřesná. Počkej chvilku venku pod širým nebem.</Muted>}
        {tooClose && nearest && (
          <Muted style={{ color: colors.gold }}>
            Do {formatDistance(nearest.d)} už je {nearest.spot.name}. Není to stejné hřiště?
          </Muted>
        )}

        <Text style={styles.label}>Název</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          maxLength={60}
          placeholder={city ? `Např. Workout ${city} – u řeky` : 'Např. Workout u sokolovny'}
          placeholderTextColor={colors.muted}
          style={styles.input}
        />

        <Text style={styles.label}>Co tam je?</Text>
        <View style={styles.row}>
          {KINDS.map(([key, info]) => (
            <Chip key={key} label={info.label} icon={info.icon} active={equipment.includes(key)} onPress={() => toggle(key)} />
          ))}
        </View>

        <Text style={styles.label}>Poznámka (nepovinné)</Text>
        <TextInput
          value={note}
          onChangeText={setNote}
          maxLength={500}
          multiline
          placeholder="Např. za školou, vchod od parku, večer osvětlené"
          placeholderTextColor={colors.muted}
          style={[styles.input, { minHeight: 80, textAlignVertical: 'top' }]}
        />

        <Button
          title="Přidat hřiště"
          icon="map-marker-plus"
          onPress={save}
          loading={saving}
          disabled={!pos || name.trim().length < 3 || equipment.length === 0}
          style={{ marginTop: 16 }}
        />
        {pos && (name.trim().length < 3 || equipment.length === 0) && <Muted style={{ fontSize: 12 }}>Vyplň název a vyber aspoň jedno nářadí.</Muted>}
        <ErrorText>{error}</ErrorText>
        <Muted style={{ fontSize: 12, marginTop: 8 }}>
          Fotku přidáš hned potom v detailu hřiště. Nesmyslná hřiště po nahlášení zmizí.
        </Muted>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  where: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8 },
  whereTitle: { color: colors.text, fontWeight: '800', fontSize: 15 },
  label: { color: colors.text, fontWeight: '700', marginTop: 12 },
  input: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, color: colors.text, fontSize: 16, padding: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
