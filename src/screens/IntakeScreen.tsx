import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Header from '../components/Header';
import { Button, Chip, ErrorText, Icon, Muted, ProgressBar } from '../components/ui';
import { AFA_STEPS, NONE, type Answers, type Field } from '../data/afa';
import { loadIntake, saveIntake } from '../lib/backend';
import { useApp } from '../state';
import { colors, radius } from '../theme';

function missing(field: Field, a: Answers): boolean {
  const v = (a[field.id] ?? '').trim();
  if (field.type === 'consent') return v !== 'ano';
  if (field.type === 'email') return v !== '' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  return !!field.required && v === '';
}

export default function IntakeScreen() {
  const app = useApp();
  const [answers, setAnswers] = useState<Answers>({});
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    loadIntake().then((a) => a && setAnswers(a)).catch(() => {});
  }, []);

  const current = AFA_STEPS[step];
  const set = (id: string, v: string) => setAnswers((a) => ({ ...a, [id]: v }));
  const invalid = current.fields.filter((f) => missing(f, answers));
  const last = step === AFA_STEPS.length - 1;

  const next = async () => {
    setTouched(true);
    if (invalid.length) return;
    setTouched(false);
    if (!last) {
      setStep((s) => s + 1);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await saveIntake(answers);
      app.toast('Dotazník uložen', { icon: 'clipboard-check' });
      app.back();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Dotazník AFA" onBack={step > 0 ? () => setStep((s) => s - 1) : app.back} />
      <View style={{ paddingHorizontal: 16 }}>
        <ProgressBar value={(step + 1) / AFA_STEPS.length} color={colors.afa} height={6} />
        <Muted style={{ fontSize: 12, marginTop: 6 }}>
          Krok {step + 1} z {AFA_STEPS.length}
        </Muted>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>{current.title}</Text>
        <Muted>{current.lead}</Muted>
        {current.fields.map((f) => {
          const bad = touched && missing(f, answers);
          const v = answers[f.id] ?? '';
          return (
            <View key={f.id} style={{ marginTop: 18 }}>
              {f.type !== 'consent' && (
                <Text style={styles.label}>
                  {f.label}
                  {f.required ? ' *' : ''}
                </Text>
              )}
              {'hint' in f && f.hint ? <Muted style={{ fontSize: 12, marginBottom: 6 }}>{f.hint}</Muted> : null}
              {f.type === 'choice' ? (
                <View style={styles.row}>
                  {f.options.map((o) => (
                    <Chip key={o} label={o} active={v === o} onPress={() => set(f.id, o)} />
                  ))}
                </View>
              ) : f.type === 'consent' ? (
                <Pressable onPress={() => set(f.id, v === 'ano' ? '' : 'ano')} style={styles.consent} accessibilityRole="checkbox" accessibilityState={{ checked: v === 'ano' }}>
                  <Icon name={v === 'ano' ? 'checkbox-marked' : 'checkbox-blank-outline'} size={24} color={v === 'ano' ? colors.accent : colors.muted} />
                  <Text style={styles.consentText}>{f.text}</Text>
                </Pressable>
              ) : (
                <>
                  <View style={styles.inputRow}>
                    <TextInput
                      value={v}
                      onChangeText={(t) => set(f.id, t)}
                      placeholder={'placeholder' in f ? f.placeholder : undefined}
                      placeholderTextColor={colors.muted}
                      multiline={f.type === 'area'}
                      keyboardType={f.type === 'number' ? 'numeric' : f.type === 'email' ? 'email-address' : 'default'}
                      autoCapitalize={f.type === 'email' ? 'none' : 'sentences'}
                      style={[styles.input, f.type === 'area' && { minHeight: 80, textAlignVertical: 'top' }, bad && { borderColor: colors.danger }]}
                      accessibilityLabel={f.label}
                    />
                    {'unit' in f && f.unit ? <Text style={styles.unit}>{f.unit}</Text> : null}
                  </View>
                  {f.type === 'area' && f.none && (
                    <View style={[styles.row, { marginTop: 6 }]}>
                      <Chip label={NONE} active={v === NONE} onPress={() => set(f.id, v === NONE ? '' : NONE)} />
                    </View>
                  )}
                </>
              )}
              {bad && <Text style={styles.err}>{f.type === 'consent' ? 'Bez souhlasu dotazník odeslat nejde.' : f.type === 'email' ? 'E-mail nevypadá správně.' : 'Vyplň prosím.'}</Text>}
            </View>
          );
        })}
        <Button title={last ? 'Odeslat dotazník' : 'Pokračovat'} icon={last ? 'send' : 'arrow-right'} variant="afa" onPress={next} loading={saving} style={{ marginTop: 28 }} />
        <ErrorText>{error}</ErrorText>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 24, fontWeight: '900', marginBottom: 4 },
  label: { color: colors.text, fontWeight: '700', marginBottom: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { flex: 1, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, color: colors.text, fontSize: 16, padding: 12 },
  unit: { color: colors.muted, fontSize: 15 },
  consent: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', backgroundColor: colors.card, padding: 14, borderRadius: radius.sm },
  consentText: { color: colors.text, flex: 1, fontSize: 14, lineHeight: 20 },
  err: { color: colors.danger, fontSize: 12, marginTop: 4 },
});
