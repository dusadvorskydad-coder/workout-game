// Domácí trénink krok za krokem: série → zápis → pauza → další. Časy se počítají z hodin, ne z tiků.
import { useEffect, useMemo, useState } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import ExerciseFigure from '../components/ExerciseFigure';
import Header from '../components/Header';
import { Button, Muted, ProgressBar } from '../components/ui';
import { beep, unlockSound } from '../lib/beep';
import { buildSteps, homeWorkoutXp, isTimed, lastSet, planById, targetOf } from '../lib/home';
import { useApp } from '../state';
import { colors, radius } from '../theme';

const clock = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s)) % 60).padStart(2, '0')}`;
const cz = (n?: number) => (n == null ? '' : String(n).replace('.', ','));
const toNum = (s: string) => {
  const n = parseFloat(s.replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : undefined;
};

/** Displej při tréninku nezhasne (kde to prohlížeč umí). */
function useAwake() {
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    let lock: { release: () => Promise<void> } | null = null;
    let gone = false;
    const ask = () =>
      (navigator as any).wakeLock
        ?.request('screen')
        .then((l: any) => (gone ? l.release() : (lock = l)))
        .catch(() => {});
    const onShow = () => document.visibilityState === 'visible' && ask();
    ask();
    document.addEventListener('visibilitychange', onShow);
    return () => {
      gone = true;
      document.removeEventListener('visibilitychange', onShow);
      lock?.release().catch(() => {});
    };
  }, []);
}

export default function HomeWorkoutScreen() {
  const app = useApp();
  useAwake();
  const a = app.home.active;
  const plan = a ? planById(app.home, a.plan) : undefined;
  const steps = useMemo(() => (plan ? buildSteps(plan) : []), [plan]);
  const step = a ? steps[a.i] : undefined;
  const [now, setNow] = useState(Date.now());
  const [kg, setKg] = useState('');
  const [val, setVal] = useState('');
  const [holdFrom, setHoldFrom] = useState<number | null>(null);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);

  // Předvyplnění podle minula; když minule vyšla všechna opakování, navrhni o kousek víc.
  const ex = step?.ex;
  const prev = useMemo(() => (a && step?.ex ? lastSet(app.home, a.plan, step) : undefined), [a?.plan, a?.i]);
  const raise = ex && !isTimed(ex) && prev?.kg && prev.reps && prev.reps >= targetOf(ex).to ? prev.kg + (ex.fig === 'lat' || ex.fig === 'tib' ? 1 : 2.5) : undefined;
  useEffect(() => {
    if (!ex) return;
    setKg(cz(raise ?? prev?.kg ?? ex.startKg));
    setVal(isTimed(ex) ? '' : String(prev?.reps ?? (targetOf(ex).from || '')));
    setHoldFrom(null);
  }, [a?.id, a?.i]);

  const restLeft = a && step?.rest != null ? Math.ceil(((a.restUntil || now + step.rest * 1000) - now) / 1000) : 0;
  const restOver = a != null && step?.rest != null && a.restUntil > 0 && now >= a.restUntil;
  const goTo = (i: number, sets = a!.sets) => {
    const s = steps[i];
    app.updateHome({ i, sets, restUntil: s?.rest != null ? Date.now() + s.rest * 1000 : 0 });
  };
  useEffect(() => {
    if (!restOver) return;
    beep(2);
    goTo(a!.i + 1);
  }, [restOver]);

  const held = holdFrom ? Math.floor((now - holdFrom) / 1000) : 0;
  const goal = ex ? targetOf(ex) : { from: 0, to: 0 };
  useEffect(() => {
    if (holdFrom && goal.from && held === goal.from) beep(1);
  }, [held]);

  if (!a || !plan) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <Header title="Trénink" onBack={app.back} />
        <Muted style={{ padding: 16 }}>Žádný trénink teď neběží.</Muted>
      </View>
    );
  }

  const saveSet = () => {
    if (!step?.ex) return;
    unlockSound();
    const timed = isTimed(step.ex);
    const n = holdFrom ? held : toNum(val);
    const rec = { c: step.ex.c, r: step.r, side: step.side, kg: toNum(kg) || undefined, ...(timed ? { sec: n ?? goal.from } : { reps: n ?? 0 }) };
    goTo(a.i + 1, [...a.sets.filter((x) => !(x.c === rec.c && x.r === rec.r && x.side === rec.side)), rec]);
  };
  const back = () => {
    let i = a.i - 1;
    while (i > 0 && steps[i].rest != null) i--;
    if (i >= 0) goTo(i);
  };
  const next = steps.slice(a.i + 1).find((s) => s.ex)?.ex;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title={plan.name} onBack={app.back} />
      <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
        <ProgressBar value={a.i / Math.max(1, steps.length)} height={6} />
        <View style={styles.meta}>
          <Muted>{clock((now - a.start) / 1000)}</Muted>
          <Text
            style={styles.quit}
            accessibilityRole="button"
            onPress={() => {
              if (!asking) return setAsking(true);
              app.back();
              app.finishHome();
            }}
          >
            {asking ? (a.sets.length ? 'Opravdu ukončit a uložit?' : 'Opravdu zrušit?') : 'Ukončit'}
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, paddingBottom: 24 }}>
        {!step && (
          <View style={{ alignItems: 'center', paddingTop: 32, gap: 8 }}>
            <Text style={styles.done}>Hotovo</Text>
            <Text style={styles.big}>{homeWorkoutXp(a.sets.length)} XP</Text>
            <Muted>
              Zapsané série: {a.sets.length} · {Math.max(1, Math.round((now - a.start) / 60000))} min
            </Muted>
          </View>
        )}
        {step?.rest != null && (
          <View style={{ alignItems: 'center' }}>
            <Muted style={{ fontSize: 16, marginTop: 12 }}>{step.text}</Muted>
            <Text style={styles.clock} accessibilityRole="timer">
              {clock(restLeft)}
            </Text>
            {next && (
              <>
                <Muted>Následuje</Muted>
                <Text style={[styles.name, { textAlign: 'center' }]}>
                  {next.name} · {next.reps}
                </Text>
                {next.fig && <ExerciseFigure id={next.fig} size={180} />}
              </>
            )}
          </View>
        )}
        {step?.ex && (
          <>
            {step.ex.fig && <ExerciseFigure id={step.ex.fig} size={200} />}
            <Text style={styles.name}>{step.ex.name}</Text>
            <Text style={styles.sets}>
              Série {step.r} z {step.ex.sets}
              {step.side ? ` · ${step.side}` : ''} · {step.ex.reps}
              {step.ex.weight ? ` · ${step.ex.weight}` : ''}
            </Text>
            {step.ex.note && <Text style={styles.note}>{step.ex.note}</Text>}
            {(step.ex.tempo || step.ex.intensity) && (
              <Muted style={{ marginTop: 4 }}>{[step.ex.tempo && step.ex.tempo !== 'X' && `Tempo ${step.ex.tempo}`, step.ex.intensity && step.ex.intensity !== '–' && `intenzita ${step.ex.intensity}`].filter(Boolean).join(' · ')}</Muted>
            )}
            {isTimed(step.ex) && (
              <View style={{ alignItems: 'center' }}>
                <Text style={styles.clock} accessibilityRole="timer">
                  {clock(holdFrom ? held : toNum(val) ?? 0)}
                </Text>
                <Button
                  title={holdFrom ? 'Zastavit' : 'Spustit stopky'}
                  icon={holdFrom ? 'stop' : 'timer-outline'}
                  variant="secondary"
                  onPress={() => {
                    unlockSound();
                    if (holdFrom) {
                      setVal(String(held));
                      setHoldFrom(null);
                    } else {
                      setNow(Date.now());
                      setHoldFrom(Date.now());
                    }
                  }}
                />
              </View>
            )}
            <View style={styles.inputs}>
              <Field label="Váha (kg)" value={kg} onChange={setKg} placeholder="0" />
              <Field label={isTimed(step.ex) ? 'Výdrž (s)' : 'Opakování'} value={holdFrom ? String(held) : val} onChange={setVal} placeholder={String(goal.from || '')} />
            </View>
            {prev && (
              <Muted style={{ marginTop: 8 }}>
                Minule {prev.kg ? `${cz(prev.kg)} kg × ` : ''}
                {prev.sec != null ? `${prev.sec} s` : prev.reps}
                {raise ? `. Dal jsi všechno, zkus ${cz(raise)} kg.` : ''}
              </Muted>
            )}
            {step.ex.video && <Button title="Video" icon="play" small variant="ghost" onPress={() => Linking.openURL(step.ex.video!)} style={{ alignSelf: 'flex-start', marginTop: 12 }} />}
          </>
        )}
      </ScrollView>

      <View style={styles.foot}>
        {!step && (
          <Button
            title="Uložit trénink"
            icon="check-bold"
            onPress={() => {
              app.back();
              app.finishHome();
            }}
            style={{ flex: 1 }}
          />
        )}
        {step?.rest != null && (
          <>
            <Button title="+15 s" variant="secondary" onPress={() => app.updateHome({ restUntil: a.restUntil + 15000 })} />
            <Button title="Přeskočit pauzu" onPress={() => goTo(a.i + 1)} style={{ flex: 1 }} />
          </>
        )}
        {step?.ex && (
          <>
            <Button title="Zpět" accessibilityLabel="Předchozí série" variant="secondary" disabled={a.i === 0} onPress={back} />
            <Button title="Série hotová" icon="check-bold" onPress={saveSet} style={{ flex: 1 }} />
          </>
        )}
      </View>
    </View>
  );
}

function Field({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Muted style={{ textAlign: 'center' }}>{label}</Muted>
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={colors.muted} inputMode="decimal" selectTextOnFocus style={styles.input} accessibilityLabel={label} />
    </View>
  );
}

const styles = StyleSheet.create({
  meta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  quit: { color: colors.muted, fontSize: 15, fontWeight: '700', paddingVertical: 12, paddingLeft: 16 },
  name: { color: colors.text, fontSize: 22, lineHeight: 28, fontWeight: '800' },
  sets: { color: colors.accent, fontSize: 16, fontWeight: '800', marginTop: 4 },
  note: { color: colors.text, fontSize: 16, lineHeight: 23, marginTop: 8 },
  clock: { color: colors.text, fontSize: 80, lineHeight: 96, fontWeight: '800', fontVariant: ['tabular-nums'] },
  done: { color: colors.text, fontSize: 32, fontWeight: '800' },
  big: { color: colors.xp, fontSize: 48, lineHeight: 58, fontWeight: '800' },
  inputs: { flexDirection: 'row', gap: 12, marginTop: 16 },
  input: { width: '100%', minHeight: 60, marginTop: 4, textAlign: 'center', fontSize: 26, fontWeight: '800', color: colors.text, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md },
  foot: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.bg },
});
