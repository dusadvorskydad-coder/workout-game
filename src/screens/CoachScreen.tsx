import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, Chip, ErrorText, Icon, Muted, SectionTitle } from '../components/ui';
import { EXERCISES } from '../data/exercises';
import { recommend, weekPlan, type Answers } from '../data/afa';
import { isOnline, isPremium, loadIntake, loadPlan, requestPremium } from '../lib/backend';
import { useApp } from '../state';
import { colors, radius } from '../theme';

export default function CoachScreen() {
  const app = useApp();
  const insets = useSafeAreaInsets();
  const [intake, setIntake] = useState<Answers | null | undefined>(undefined);
  const [plan, setPlan] = useState<{ body: string; at: string } | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const premium = isPremium(app.profile);

  useEffect(() => {
    loadIntake().then(setIntake).catch(() => setIntake(null));
    loadPlan().then(setPlan).catch(() => {});
  }, [app.stack.length]);

  const rec = intake ? recommend(intake) : null;

  const ask = async () => {
    setBusy(true);
    setError(null);
    try {
      await requestPremium(note);
      setSent(true);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, paddingTop: insets.top + 16, paddingBottom: 40 }}>
      <View style={styles.brand}>
        <View style={styles.logo}>
          <Text style={styles.logoText}>AFA</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Trenér</Text>
          <Text style={styles.sub}>All for Athletes · Stronger Every Session</Text>
        </View>
        {premium && <Chip label="Člen" icon="crown" color={colors.gold} />}
      </View>

      {app.profile?.isCoach && (
        <Card style={{ borderColor: colors.afa, marginTop: 14 }}>
          <Text style={styles.cardTitle}>Jsi trenér AFA</Text>
          <Muted>Dotazníky klientů, chat a jejich plány.</Muted>
          <Button title="Moji klienti" icon="account-group" variant="afa" small onPress={() => app.push({ name: 'clients' })} style={{ marginTop: 10 }} />
        </Card>
      )}

      {/* Dotazník */}
      <SectionTitle>1. Vstupní dotazník</SectionTitle>
      {intake === undefined ? (
        <Muted>Načítám…</Muted>
      ) : intake ? (
        <Card>
          <View style={styles.row}>
            <Icon name="clipboard-check" size={24} color={colors.accent} />
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Dotazník vyplněný</Text>
              <Muted>
                Cíl: {intake.cil ?? '–'} · {intake.tydne ?? '–'} týdně
              </Muted>
            </View>
          </View>
          <Button title="Upravit odpovědi" icon="pencil" variant="ghost" small onPress={() => app.push({ name: 'intake' })} style={{ marginTop: 12, alignSelf: 'flex-start' }} />
        </Card>
      ) : (
        <Card>
          <Text style={styles.cardTitle}>Začni dotazníkem AFA</Text>
          <Muted>Pár minut: zdraví, pohyb, životní styl a cíle. Hned potom dostaneš doporučený trénink na míru.</Muted>
          <Button title="Vyplnit dotazník" icon="clipboard-text" variant="afa" onPress={() => app.push({ name: 'intake' })} style={{ marginTop: 14 }} />
        </Card>
      )}

      {/* Doporučení */}
      {rec && (
        <>
          <SectionTitle>2. Tvůj trénink na míru</SectionTitle>
          <Card>
            <View style={styles.row}>
              <Chip label={`Úroveň: ${rec.level}`} icon="signal-cellular-2" color={colors.accent} />
              <Chip label={`${rec.perWeek}× týdně`} icon="calendar-week" color={colors.accent} />
            </View>
            <Muted style={{ marginTop: 10 }}>{rec.focus}</Muted>
            <View style={styles.week}>
              {weekPlan(rec).map((d) => (
                <View key={d.day} style={styles.day}>
                  <Text style={styles.dayName}>{d.day}</Text>
                  <Text style={styles.daySession} numberOfLines={2}>
                    {d.session}
                  </Text>
                </View>
              ))}
            </View>
          </Card>
          {rec.cautions.length > 0 && (
            <Card style={{ borderColor: colors.gold, marginTop: 10, gap: 6 }}>
              {rec.cautions.map((c, i) => (
                <View key={i} style={styles.row}>
                  <Icon name="alert" size={18} color={colors.gold} />
                  <Text style={styles.caution}>{c}</Text>
                </View>
              ))}
            </Card>
          )}
          {rec.sessions.map((s) => (
            <Card key={s.name} style={{ marginTop: 10 }}>
              <Text style={styles.cardTitle}>{s.name}</Text>
              {s.items.map((it) => (
                <View key={it.exercise} style={styles.item}>
                  <Text style={styles.itemName} onPress={() => app.push({ name: 'exercise', exerciseId: it.exercise })}>
                    {EXERCISES[it.exercise]?.name}
                  </Text>
                  <Text style={styles.itemDose}>{it.dose}</Text>
                </View>
              ))}
            </Card>
          ))}
          <Muted style={{ marginTop: 8, fontSize: 12 }}>Klepni na cvik pro návod. Doporučení je automatické; přesný plán ti sestaví trenér.</Muted>
        </>
      )}

      {/* Prémium */}
      <SectionTitle>{rec ? '3.' : '2.'} Osobní trenér</SectionTitle>
      {premium ? (
        <>
          <Card>
            <Text style={styles.cardTitle}>Plán od trenéra</Text>
            {plan ? (
              <>
                <Text style={styles.plan}>{plan.body}</Text>
                <Muted style={{ fontSize: 12, marginTop: 6 }}>Upraveno {new Date(plan.at).toLocaleDateString('cs-CZ')}</Muted>
              </>
            ) : (
              <Muted>Trenér ti plán připraví podle dotazníku. Ozve se v chatu.</Muted>
            )}
          </Card>
          <Button title="Chat s trenérem" icon="chat" variant="afa" onPress={() => app.push({ name: 'chat' })} style={{ marginTop: 12 }} />
        </>
      ) : (
        <Card style={{ borderColor: colors.afa }}>
          <Text style={styles.cardTitle}>Členství AFA</Text>
          {[
            ['chat', 'Chat přímo s trenérem AFA'],
            ['clipboard-list', 'Tréninkový plán na míru podle dotazníku'],
            ['video-check', 'Kontrola techniky a nejlepší varianty cviků pro tebe'],
            ['trophy-variant', 'Vlastní výzvy na hřištích pro ostatní hráče'],
          ].map(([icon, text]) => (
            <View key={text} style={[styles.row, { marginTop: 10 }]}>
              <Icon name={icon} size={20} color={colors.afa} />
              <Text style={styles.benefit}>{text}</Text>
            </View>
          ))}
          {sent ? (
            <Muted style={{ marginTop: 14, color: colors.accent }}>Žádost odeslána. Trenér AFA se ti ozve s podmínkami a aktivuje členství.</Muted>
          ) : (
            <>
              <TextInput
                value={note}
                onChangeText={setNote}
                placeholder="Co od trenéra potřebuješ? (nepovinné)"
                placeholderTextColor={colors.muted}
                multiline
                maxLength={500}
                style={styles.input}
              />
              <Button title="Mám zájem o členství" icon="crown" variant="afa" onPress={ask} loading={busy} disabled={!isOnline} />
              {!intake && <Muted style={{ marginTop: 8, fontSize: 12 }}>Tip: vyplň nejdřív dotazník, trenér tak bude mít vše po ruce.</Muted>}
            </>
          )}
          <ErrorText>{error}</ErrorText>
        </Card>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logo: { width: 54, height: 54, borderRadius: 14, backgroundColor: colors.afa, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '45deg' }] },
  logoText: { color: '#fff', fontWeight: '900', fontSize: 15, transform: [{ rotate: '-45deg' }] },
  title: { color: colors.text, fontSize: 30, fontWeight: '900' },
  sub: { color: colors.muted, fontSize: 13 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  cardTitle: { color: colors.text, fontSize: 17, fontWeight: '800', marginBottom: 4 },
  week: { flexDirection: 'row', gap: 6, marginTop: 14 },
  day: { flex: 1, backgroundColor: colors.cardAlt, borderRadius: radius.sm, padding: 8, alignItems: 'center' },
  dayName: { color: colors.accent, fontWeight: '900' },
  daySession: { color: colors.text, fontSize: 10, textAlign: 'center', marginTop: 4 },
  caution: { color: colors.text, fontSize: 13, flex: 1 },
  item: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.border, gap: 10 },
  itemName: { color: colors.accent, fontSize: 15, fontWeight: '700', flex: 1 },
  itemDose: { color: colors.text, fontSize: 14 },
  plan: { color: colors.text, fontSize: 15, lineHeight: 22, marginTop: 6 },
  benefit: { color: colors.text, fontSize: 15, flex: 1 },
  input: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    color: colors.text,
    fontSize: 15,
    padding: 12,
    marginVertical: 14,
    minHeight: 70,
    textAlignVertical: 'top',
  },
});
