import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Header from '../components/Header';
import { Button, ErrorText, Muted } from '../components/ui';
import { parseImport } from '../lib/home';
import { clearImportLink } from '../lib/importLink';
import { useApp } from '../state';
import { colors, radius } from '../theme';

/** Načtení plánů a deníku z hráčovy appky: odkazem, nebo vloženým kódem. Nic se neuloží bez potvrzení. */
export default function HomeImportScreen({ code }: { code?: string }) {
  const app = useApp();
  const [text, setText] = useState(code ?? '');
  const data = useMemo(() => (text.trim() ? parseImport(text) : null), [text]);
  const close = () => {
    clearImportLink();
    app.back();
  };
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Tréninky z mé aplikace" onBack={close} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 12 }} keyboardShouldPersistTaps="handled">
        {data ? (
          <>
            <Text style={styles.big}>Našel jsem tvoje tréninky</Text>
            {data.plans.map((p) => (
              <View key={p.id} style={styles.row}>
                <Text style={styles.name}>{p.name}</Text>
                <Muted>Cviků: {p.ex.length}</Muted>
              </View>
            ))}
            <Muted>
              {data.logs.length ? `Odcvičené tréninky z deníku: ${data.logs.length}. ` : 'Deník je zatím prázdný. '}
              Uloží se jen do tohoto telefonu.
            </Muted>
            <Button
              title="Přidat do hry"
              icon="check-bold"
              onPress={() => {
                app.importHome(data);
                clearImportLink();
                app.goHomeTraining();
                app.toast('Tréninky jsou ve hře', { icon: 'check-bold' });
              }}
            />
          </>
        ) : (
          <>
            <Text style={styles.big}>Jak na to</Text>
            <Text style={styles.text}>1. Otevři svoji aplikaci „Můj tréninkový plán“.</Text>
            <Text style={styles.text}>2. Na záložce Dnes ťukni na „Poslat do hry“. Hra se otevře sama.</Text>
            <Text style={styles.text}>3. Když se neotevře, ťukni tam na „Zkopírovat kód“ a vlož ho sem.</Text>
            <TextInput value={text} onChangeText={setText} placeholder="Sem vlož kód" placeholderTextColor={colors.muted} multiline style={styles.input} accessibilityLabel="Kód z aplikace" autoCapitalize="none" autoCorrect={false} />
            {text.trim() !== '' && <ErrorText>Tenhle kód nejde přečíst. Zkopíruj ho v aplikaci znovu celý.</ErrorText>}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  big: { color: colors.text, fontSize: 24, fontWeight: '800' },
  text: { color: colors.text, fontSize: 16, lineHeight: 24 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border },
  name: { color: colors.text, fontSize: 17, fontWeight: '700', flexShrink: 1 },
  input: { minHeight: 120, maxHeight: 200, padding: 12, fontSize: 16, color: colors.text, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, textAlignVertical: 'top' },
});
