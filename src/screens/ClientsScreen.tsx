import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Header from '../components/Header';
import { Button, Card, Chip, ErrorText, Icon, Muted, SectionTitle } from '../components/ui';
import { AFA_STEPS, recommend, type Answers } from '../data/afa';
import { loadClientIntake, loadClients, loadPlan, savePlan, type Client } from '../lib/backend';
import { useApp } from '../state';
import { colors, radius } from '../theme';

export default function ClientsScreen() {
  const app = useApp();
  const [clients, setClients] = useState<Client[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    loadClients().then(setClients).catch((e) => setError(e.message));
  }, []);
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Moji klienti" onBack={app.back} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <ErrorText>{error}</ErrorText>
        {clients == null ? (
          <Muted>Načítám…</Muted>
        ) : clients.length === 0 ? (
          <Muted>Zatím nikdo nevyplnil dotazník.</Muted>
        ) : (
          clients.map((c) => (
            <Pressable key={c.id} onPress={() => app.push({ name: 'client', clientId: c.id })} style={styles.row} accessibilityRole="button">
              <Icon name="account" size={26} color={c.premium ? colors.gold : colors.muted} />
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{c.name || c.nickname}</Text>
                <Muted>
                  {c.nickname} · {c.goal || 'bez cíle'} · {new Date(c.updatedAt).toLocaleDateString('cs-CZ')}
                </Muted>
              </View>
              {c.premium && <Chip label="Člen" icon="crown" color={colors.gold} />}
            </Pressable>
          ))
        )}
      </ScrollView>
    </View>
  );
}

export function ClientScreen({ clientId }: { clientId: string }) {
  const app = useApp();
  const [intake, setIntake] = useState<Answers | null>(null);
  const [plan, setPlan] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    loadClientIntake(clientId).then(setIntake).catch((e) => setError(e.message));
    loadPlan(clientId).then((p) => p && setPlan(p.body)).catch(() => {});
  }, [clientId]);
  const rec = intake ? recommend(intake) : null;

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await savePlan(clientId, plan);
      app.toast('Plán uložen', { icon: 'check' });
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title={intake?.jmeno || 'Klient'} onBack={app.back} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <ErrorText>{error}</ErrorText>
        <Button title="Chat s klientem" icon="chat" variant="afa" onPress={() => app.push({ name: 'chat', clientId })} />
        <SectionTitle>Plán pro klienta</SectionTitle>
        <TextInput value={plan} onChangeText={setPlan} multiline placeholder="Po: … Út: …" placeholderTextColor={colors.muted} style={styles.plan} />
        <Button title="Uložit plán" icon="content-save" onPress={save} loading={saving} style={{ marginTop: 10 }} />
        {rec && (
          <>
            <SectionTitle>Automatické doporučení</SectionTitle>
            <Card>
              <Text style={styles.name}>
                {rec.level} · {rec.perWeek}× týdně
              </Text>
              <Muted>{rec.focus}</Muted>
              {rec.cautions.map((c) => (
                <Text key={c} style={{ color: colors.gold, marginTop: 6 }}>
                  Pozor: {c}
                </Text>
              ))}
            </Card>
          </>
        )}
        <SectionTitle>Dotazník</SectionTitle>
        {!intake ? (
          <Muted>Načítám…</Muted>
        ) : (
          AFA_STEPS.map((s) => (
            <Card key={s.title} style={{ marginBottom: 10 }}>
              <Text style={styles.name}>{s.title}</Text>
              {s.fields
                .filter((f) => f.type !== 'consent')
                .map((f) => (
                  <View key={f.id} style={{ marginTop: 8 }}>
                    <Muted style={{ fontSize: 12 }}>{f.label}</Muted>
                    <Text style={{ color: colors.text, fontSize: 15 }}>{intake[f.id] || '–'}</Text>
                  </View>
                ))}
            </Card>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12, alignItems: 'center', padding: 14, backgroundColor: colors.card, borderRadius: radius.md, marginBottom: 8 },
  name: { color: colors.text, fontSize: 16, fontWeight: '800' },
  plan: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, color: colors.text, fontSize: 15, padding: 12, minHeight: 160, textAlignVertical: 'top' },
});
