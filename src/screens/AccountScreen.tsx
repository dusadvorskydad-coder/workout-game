import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Header from '../components/Header';
import { Button, Card, ErrorText, Muted, SectionTitle } from '../components/ui';
import { linkEmail, signInWithEmail, signOut } from '../lib/backend';
import { useApp } from '../state';
import { colors, radius } from '../theme';

const valid = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());

export default function AccountScreen() {
  const app = useApp();
  const email = app.profile?.email;
  const [linkValue, setLinkValue] = useState('');
  const [loginValue, setLoginValue] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (kind: string, fn: () => Promise<void>, ok: string) => {
    setBusy(kind);
    setError(null);
    setMessage(null);
    try {
      await fn();
      setMessage(ok);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Účet" onBack={app.back} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        {message && (
          <Card style={{ borderColor: colors.accent, marginBottom: 12 }}>
            <Text style={{ color: colors.text }}>{message}</Text>
          </Card>
        )}
        <ErrorText>{error}</ErrorText>

        {email ? (
          <Card>
            <Text style={styles.title}>{email}</Text>
            <Muted>Tvůj postup je uložený k tomuto e-mailu.</Muted>
            <Button
              title="Odhlásit se"
              icon="logout"
              variant="ghost"
              small
              style={{ marginTop: 14, alignSelf: 'flex-start' }}
              onPress={() => run('out', async () => { await signOut(); await app.refresh(); }, 'Odhlášeno. Teď hraješ jako nový hráč bez registrace.')}
              loading={busy === 'out'}
            />
          </Card>
        ) : (
          <>
            <SectionTitle>Uložit postup</SectionTitle>
            <Card>
              <Muted>Zadej e-mail, pošleme na něj potvrzovací odkaz. Tvoje body, odznaky a výsledky zůstanou.</Muted>
              <TextInput
                value={linkValue}
                onChangeText={setLinkValue}
                placeholder="jmeno@email.cz"
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="email"
                style={styles.input}
                accessibilityLabel="E-mail k uložení postupu"
              />
              <Button
                title="Poslat potvrzení"
                icon="email-fast"
                onPress={() => run('link', () => linkEmail(linkValue), `Hotovo. Klikni na odkaz v e-mailu ${linkValue.trim()} (zkontroluj i spam).`)}
                disabled={!valid(linkValue)}
                loading={busy === 'link'}
              />
            </Card>

            <SectionTitle>Už máš účet z jiného telefonu?</SectionTitle>
            <Card>
              <Muted>Pošleme ti přihlašovací odkaz. Pozor: postup z tohoto zařízení bez e-mailu se nepřenese.</Muted>
              <TextInput
                value={loginValue}
                onChangeText={setLoginValue}
                placeholder="jmeno@email.cz"
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                keyboardType="email-address"
                style={styles.input}
                accessibilityLabel="E-mail k přihlášení"
              />
              <Button
                title="Poslat přihlašovací odkaz"
                icon="login"
                variant="secondary"
                onPress={() => run('login', () => signInWithEmail(loginValue), 'Odkaz je na cestě. Otevři ho na tomto telefonu.')}
                disabled={!valid(loginValue)}
                loading={busy === 'login'}
              />
            </Card>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 17, fontWeight: '800', marginBottom: 4 },
  input: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    color: colors.text,
    fontSize: 16,
    padding: 12,
    marginVertical: 12,
  },
});
