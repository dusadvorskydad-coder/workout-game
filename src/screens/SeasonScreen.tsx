import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Header from '../components/Header';
import MonthCalendar from '../components/MonthCalendar';
import { Button, Icon, Muted, SectionTitle } from '../components/ui';
import { challengeName, FREE_WEEKS, GOAL, GOAL_OUT, MAX_GAP, MILESTONES, MIN_HOME_SETS, nextStart } from '../lib/challenge';
import { pragueDay } from '../lib/game';
import { useApp } from '../state';
import { colors } from '../theme';

const cz = (d: string) => `${+d.slice(8)}. ${+d.slice(5, 7)}.`;

/** Sezónní výzva jako stezka se 24 stanovišti a pod ní kalendář pohybu. */
export default function SeasonScreen() {
  const app = useApp();
  const c = app.challenge;
  const today = pragueDay();
  const waiting = c?.status === 'running' && c.start > today;
  const count = c?.trainings.length ?? 0;
  const missingOut = Math.max(0, GOAL_OUT - (c?.outCount ?? 0));
  const from = nextStart(c, today);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title={c ? c.name : challengeName(today)} onBack={app.back} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <Text style={styles.count}>
          {count}
          <Text style={styles.of}> z {GOAL} tréninků</Text>
        </Text>
        <Muted style={{ fontSize: 16, lineHeight: 23 }}>
          {!c
            ? `Dvanáct týdnů, ${GOAL} tréninků, z toho aspoň ${GOAL_OUT} venku. Vychází to na dva týdně.`
            : c.status === 'done'
              ? `Dokončeno ${cz(c.endedOn!)} Čepice vytrvalce je tvoje, nasadíš si ji u postavičky.`
              : c.status === 'failed'
                ? `Tenhle pokus skončil ${cz(c.endedOn!)} Body za milníky ti zůstaly. Zkus to znovu.`
                : waiting
                  ? `Začíná ${cz(c.start)}`
                  : `Běží do ${cz(c.end)} Další trénink dej nejpozději ${cz(c.nextBy)}`}
        </Muted>

        <View style={{ marginTop: 20 }}>
          {MILESTONES.map((m, row) => {
            const done = (c?.reached.length ?? 0) > row;
            return (
              <View key={m.at} style={styles.row}>
                <View style={styles.line} />
                {Array.from({ length: 6 }, (_, i) => {
                  const n = row * 6 + i;
                  const t = c?.trainings[n];
                  const next = n === count && c?.status === 'running' && !waiting;
                  return (
                    <View
                      key={i}
                      style={[styles.stop, t && { backgroundColor: t.out ? colors.xp : colors.accent, borderColor: t.out ? colors.xp : colors.accent }, next && { borderColor: colors.accent }]}
                      accessibilityLabel={`Trénink ${n + 1}: ${t ? (t.out ? 'venku' : 'doma') : 'zatím ne'}`}
                    >
                      {t ? <Icon name={t.out ? 'pine-tree' : 'home'} size={20} color={t.out ? colors.bg : colors.accentText} /> : <Text style={[styles.num, next && { color: colors.accent }]}>{n + 1}</Text>}
                    </View>
                  );
                })}
                <Text style={[styles.xp, done && { color: colors.xp }]} accessibilityLabel={`Milník ${m.at} tréninků: ${m.xp} XP${done ? ', získáno' : ''}`}>
                  +{m.xp}
                </Text>
              </View>
            );
          })}
        </View>

        {c?.status === 'running' && (
          <View style={styles.facts}>
            <Fact icon="pine-tree" text={missingOut ? `Venku ještě ${missingOut}×` : 'Venku splněno'} />
            <Fact icon="snowflake" text={`Týdny volna: ${c.freeLeft}`} />
          </View>
        )}
        {c?.status !== 'running' && (
          <Button title={from > today ? 'Začít novou od zítřka' : c ? 'Začít znovu' : 'Začít výzvu'} icon="flag-checkered" onPress={app.startChallenge} style={{ marginTop: 16 }} />
        )}

        <SectionTitle>Kalendář</SectionTitle>
        <MonthCalendar days={app.days} />

        <SectionTitle>Jak to funguje</SectionTitle>
        <Rule title="Co je trénink">Check-in nebo výsledek na hřišti, běh aspoň 1 km, nebo {MIN_HOME_SETS} sérií doma. Počítá se jeden za den.</Rule>
        <Rule title="Nemoc a dovolená">
          Pauza může mít až {MAX_GAP} dní. Když je delší, sama se ti odečte z {FREE_WEEKS} týdnů volna. Nic nenastavuješ.
        </Rule>
        <Rule title="Odměna">Body na každém milníku, odznak Vytrvalec a čepice pro postavičku na konci.</Rule>
      </ScrollView>
    </View>
  );
}

function Fact({ icon, text }: { icon: string; text: string }) {
  return (
    <View style={styles.fact}>
      <Icon name={icon} size={20} color={colors.xp} />
      <Text style={styles.factText}>{text}</Text>
    </View>
  );
}
function Rule({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={styles.rule}>{title}</Text>
      <Muted style={{ fontSize: 15, lineHeight: 22 }}>{children}</Muted>
    </View>
  );
}

const styles = StyleSheet.create({
  count: { color: colors.text, fontSize: 64, lineHeight: 72, fontWeight: '800', fontVariant: ['tabular-nums'] },
  of: { color: colors.muted, fontSize: 22, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  line: { position: 'absolute', left: 20, right: 56, top: 19, borderTopWidth: 2, borderStyle: 'dashed', borderColor: colors.accent },
  stop: { width: 40, height: 40, borderRadius: 20, borderWidth: 2, borderColor: colors.border, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  num: { color: colors.muted, fontSize: 15, fontWeight: '700' },
  xp: { width: 48, textAlign: 'right', color: colors.muted, fontSize: 16, fontWeight: '800' },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 20, marginTop: 6 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  factText: { color: colors.text, fontSize: 16, fontWeight: '700' },
  rule: { color: colors.text, fontSize: 16, fontWeight: '800' },
});
