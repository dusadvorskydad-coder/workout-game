// Panel cesty na hřiště: zbývá, čas na bonus, body naživo a příchod.
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { distanceM, formatDistance } from '../lib/geo';
import { pragueDay } from '../lib/game';
import { WALK_XP, distanceXp, progressOnPath, walkedToday } from '../lib/walk';
import { SPOTS_BY_ID, useApp } from '../state';
import { alpha, colors, radius, shadow } from '../theme';
import { Button, Icon, ProgressBar } from './ui';

const ARRIVE_M = 35;

export default function WalkPanel() {
  const app = useApp();
  const walk = app.walk!;
  const spot = SPOTS_BY_ID.get(walk.spotId)!;
  const pos = app.location.coords;
  const [now, setNow] = useState(Date.now());
  const [arrived, setArrived] = useState<{ xp: number; parts: string[]; repeat: boolean } | null>(null);
  const lastReroute = useRef(0);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const prog = pos ? progressOnPath(walk.path, pos) : null;
  const straight = pos ? distanceM(pos, spot) : null;
  const remaining = prog ? Math.max(straight ?? 0, Math.min(prog.remainingM, walk.startM * 1.5)) : walk.startM;
  const walked = Math.max(0, walk.startM - remaining);
  const elapsed = Math.round((now - walk.startedAt) / 1000);
  const left = walk.targetS - elapsed;
  const repeat = walkedToday(app.walks, spot.id);
  const liveXp = repeat ? 0 : distanceXp(walked);
  const etaMin = Math.max(1, Math.round(remaining / 1.35 / 60));

  // Odbočil jsi z trasy: přepočítej (nejvýš jednou za 20 s).
  useEffect(() => {
    if (pos && prog && prog.offRouteM > 45 && Date.now() - lastReroute.current > 20000 && !arrived) {
      lastReroute.current = Date.now();
      app.rerouteWalk(pos);
    }
  }, [pos?.lat, pos?.lon]);

  // Příchod na hřiště.
  useEffect(() => {
    if (arrived || straight == null || straight > ARRIVE_M + (spot.radiusM ?? 0)) return;
    if (repeat) {
      setArrived({ xp: 0, parts: ['Dnes už jsi sem body za cestu dostal.'], repeat: true });
      return;
    }
    const parts = [`Cesta: +${distanceXp(walk.startM)} XP`, `Příchod: +${WALK_XP.arrive} XP`];
    let xp = distanceXp(walk.startM) + WALK_XP.arrive;
    if (left > 0) {
      xp += WALK_XP.speedBonus;
      parts.push(`Bonus za rychlost: +${WALK_XP.speedBonus} XP`);
    }
    setArrived({ xp, parts, repeat: false });
  }, [straight]);

  if (arrived) {
    return (
      <View style={[styles.card, { borderColor: colors.accent }]}>
        <Text style={styles.big}>🎉 Jsi na místě!</Text>
        <Text style={styles.title}>{spot.name}</Text>
        {arrived.xp > 0 && <Text style={styles.xp}>+{arrived.xp} XP</Text>}
        {arrived.parts.map((p) => (
          <Text key={p} style={styles.sub}>
            {p}
          </Text>
        ))}
        <Button
          title="Check-in a cvičit"
          icon="map-marker-check"
          onPress={() => {
            app.finishWalk(arrived.repeat ? null : { spotId: spot.id, day: pragueDay(), xp: arrived.xp });
            if (!arrived.repeat) app.toast(`Došel jsi na hřiště`, { xp: arrived.xp, icon: 'walk' });
            app.push({ name: 'spot', spotId: spot.id });
          }}
          style={{ marginTop: 10 }}
        />
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={styles.label}>Jdeš na hřiště</Text>
          <Text style={styles.title} numberOfLines={1}>
            {spot.name}
          </Text>
        </View>
        <Pressable onPress={() => app.finishWalk(null)} style={styles.close} accessibilityRole="button" accessibilityLabel="Zrušit cestu">
          <Icon name="close" size={20} />
        </Pressable>
      </View>

      <View style={styles.stats}>
        <Stat value={formatDistance(remaining)} label={`zbývá · ${etaMin} min`} />
        <Stat value={repeat ? '–' : `+${liveXp}`} label={repeat ? 'dnes už bodováno' : 'XP za cestu'} color={colors.accent} />
        <Stat
          value={left > 0 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : '0:00'}
          label={left > 0 ? `bonus +${WALK_XP.speedBonus} XP` : 'bonus propadl'}
          color={left > 60 ? colors.gold : colors.danger}
        />
      </View>
      <ProgressBar value={walk.startM > 0 ? walked / walk.startM : 0} />
      {!walk.real && <Text style={[styles.sub, { marginTop: 6 }]}>Trasa podle ulic není k dispozici, ukazuju přímý směr.</Text>}
    </View>
  );
}

function Stat({ value, label, color }: { value: string; label: string; color?: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Text style={[styles.value, color ? { color } : null]}>{value}</Text>
      <Text style={styles.sub} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: alpha(colors.card, 0.97), borderRadius: radius.lg, padding: 14, borderWidth: 1, borderColor: colors.border, ...shadow },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  label: { color: colors.accent, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.6 },
  title: { color: colors.text, fontSize: 18, fontWeight: '900' },
  close: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  stats: { flexDirection: 'row', marginVertical: 12 },
  value: { color: colors.text, fontSize: 22, fontWeight: '900' },
  sub: { color: colors.muted, fontSize: 12 },
  big: { color: colors.text, fontSize: 24, fontWeight: '900' },
  xp: { color: colors.accent, fontSize: 30, fontWeight: '900', marginVertical: 4 },
});
