import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Header from '../components/Header';
import { Button, ErrorText, Muted } from '../components/ui';
import { loadMessages, sendMessage, type Message } from '../lib/backend';
import { useApp } from '../state';
import { colors, radius } from '../theme';

/** Chat klienta s trenérem. Trenér otevírá chat konkrétního klienta (clientId). */
export default function ChatScreen({ clientId }: { clientId?: string }) {
  const app = useApp();
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scroll = useRef<any>(null);
  const me = app.profile?.id;

  const load = useCallback(() => loadMessages(clientId).then(setMessages).catch(() => {}), [clientId]);
  useEffect(() => {
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, [load]);

  const send = async () => {
    const body = text.trim();
    if (!body) return;
    setSending(true);
    setError(null);
    try {
      await sendMessage(body, clientId);
      setText('');
      await load();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header title={clientId ? 'Chat s klientem' : 'Trenér AFA'} onBack={app.back} />
      <ScrollView ref={scroll} contentContainerStyle={{ padding: 16, gap: 8 }} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}>
        {messages.length === 0 && <Muted>{clientId ? 'Zatím žádné zprávy.' : 'Napiš trenérovi, co potřebuješ. Odpoví ti tady.'}</Muted>}
        {messages.map((m) => {
          const mine = m.senderId === me;
          return (
            <View key={m.id} style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
              <Text style={[styles.body, mine && { color: colors.accentText }]}>{m.body}</Text>
              <Text style={[styles.time, mine && { color: colors.accentText, opacity: 0.7 }]}>
                {new Date(m.at).toLocaleString('cs-CZ', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}
              </Text>
            </View>
          );
        })}
      </ScrollView>
      <ErrorText>{error}</ErrorText>
      <View style={[styles.bar, { paddingBottom: insets.bottom + 10 }]}>
        <TextInput value={text} onChangeText={setText} placeholder="Zpráva…" placeholderTextColor={colors.muted} multiline maxLength={2000} style={styles.input} accessibilityLabel="Zpráva" />
        <Button title="" icon="send" onPress={send} loading={sending} disabled={!text.trim()} accessibilityLabel="Odeslat" />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  bubble: { maxWidth: '82%', padding: 12, borderRadius: radius.md },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.accent, borderBottomRightRadius: 4 },
  theirs: { alignSelf: 'flex-start', backgroundColor: colors.card, borderBottomLeftRadius: 4 },
  body: { color: colors.text, fontSize: 15, lineHeight: 21 },
  time: { color: colors.muted, fontSize: 10, marginTop: 4, alignSelf: 'flex-end' },
  bar: { flexDirection: 'row', gap: 8, padding: 10, borderTopWidth: 1, borderTopColor: colors.border, alignItems: 'flex-end' },
  input: { flex: 1, backgroundColor: colors.card, borderRadius: radius.md, color: colors.text, fontSize: 16, paddingHorizontal: 14, paddingVertical: 10, maxHeight: 120 },
});
