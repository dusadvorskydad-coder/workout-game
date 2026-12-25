import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ActiveDays } from '../lib/challenge';
import { addDays } from '../lib/challenge';
import { pragueDay } from '../lib/game';
import { colors } from '../theme';
import { Icon, Muted } from './ui';

const MONTHS = ['Leden', 'Únor', 'Březen', 'Duben', 'Květen', 'Červen', 'Červenec', 'Srpen', 'Září', 'Říjen', 'Listopad', 'Prosinec'];
const describe = (k?: { out: boolean; home: boolean }) => (!k ? 'bez pohybu' : k.out && k.home ? 'venku i doma' : k.out ? 'venku' : k.home ? 'doma' : 'splněný úkol');

/** Měsíc s vyznačenými dny: venku zeleně, doma červeně, obojí napůl. */
export default function MonthCalendar({ days }: { days: ActiveDays }) {
  const today = pragueDay();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [y, m] = month.split('-').map(Number);
  const first = `${month}-01`;
  const offset = (new Date(`${first}T12:00:00Z`).getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (string | null)[] = [...Array(offset).fill(null), ...Array.from({ length: count }, (_, i) => addDays(first, i))];
  while (cells.length % 7) cells.push(null);
  const move = (n: number) => setMonth(new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7));
  const isNow = month === today.slice(0, 7);
  const used = cells.filter((d) => d && days.has(d)).length;

  return (
    <View>
      <View style={styles.head}>
        <Pressable onPress={() => move(-1)} style={styles.arrow} accessibilityRole="button" accessibilityLabel="Předchozí měsíc">
          <Icon name="chevron-left" size={26} />
        </Pressable>
        <View style={{ alignItems: 'center' }}>
          <Text style={styles.month}>
            {MONTHS[m - 1]} {y}
          </Text>
          <Muted>Dny s pohybem: {used}</Muted>
        </View>
        <Pressable onPress={() => move(1)} disabled={isNow} style={[styles.arrow, isNow && { opacity: 0.3 }]} accessibilityRole="button" accessibilityLabel="Další měsíc">
          <Icon name="chevron-right" size={26} />
        </Pressable>
      </View>
      <View style={styles.row}>
        {['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne'].map((d) => (
          <Text key={d} style={styles.dow}>
            {d}
          </Text>
        ))}
      </View>
      {Array.from({ length: cells.length / 7 }, (_, w) => (
        <View key={w} style={styles.row}>
          {cells.slice(w * 7, w * 7 + 7).map((d, i) => {
            const k = d ? days.get(d) : undefined;
            const filled = k && (k.out || k.home);
            return (
              <View key={i} style={styles.cell} accessibilityLabel={d ? `${+d.slice(8)}. ${m}.: ${describe(k)}` : undefined}>
                {d && (
                  <View style={[styles.day, k && !filled && { borderWidth: 2, borderColor: colors.muted }, d === today && !filled && { borderWidth: 2, borderColor: colors.text }]}>
                    {filled && (
                      <View style={styles.fill}>
                        {k.out && <View style={{ flex: 1, backgroundColor: colors.xp }} />}
                        {k.home && <View style={{ flex: 1, backgroundColor: colors.accent }} />}
                      </View>
                    )}
                    <Text style={[styles.num, d > today && { color: colors.muted }, filled && { color: k.home ? colors.accentText : colors.bg, fontWeight: '800' }, d === today && { fontWeight: '800' }]}>{+d.slice(8)}</Text>
                  </View>
                )}
              </View>
            );
          })}
        </View>
      ))}
      <View style={styles.legend}>
        <Key label="venku" style={{ backgroundColor: colors.xp }} />
        <Key label="doma" style={{ backgroundColor: colors.accent }} />
        <Key label="jen úkol" style={{ borderWidth: 2, borderColor: colors.muted }} />
      </View>
    </View>
  );
}

function Key({ label, style }: { label: string; style: object }) {
  return (
    <View style={styles.key}>
      <View style={[styles.dot, style]} />
      <Muted>{label}</Muted>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  month: { color: colors.text, fontSize: 18, fontWeight: '800' },
  row: { flexDirection: 'row' },
  dow: { flex: 1, textAlign: 'center', color: colors.muted, fontSize: 13, fontWeight: '600', paddingVertical: 4 },
  cell: { flex: 1, height: 44, alignItems: 'center', justifyContent: 'center' },
  day: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, flexDirection: 'row' },
  num: { color: colors.text, fontSize: 15, fontVariant: ['tabular-nums'] },
  legend: { flexDirection: 'row', gap: 18, justifyContent: 'center', marginTop: 8 },
  key: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 14, height: 14, borderRadius: 7 },
});
