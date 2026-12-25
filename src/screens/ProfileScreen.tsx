import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MonthCalendar from '../components/MonthCalendar';
import AvatarView from '../components/AvatarView';
import { Button, Card, Icon, Muted, ProgressBar, SectionTitle } from '../components/ui';
import { isOnline, serverDown } from '../lib/backend';
import { canBackup, downloadBackup, pickBackup, restoreBackup } from '../lib/backup';
import { levelTitle } from '../lib/game';
import { SPOTS_BY_ID, useApp } from '../state';
import { THEMES, alpha, chooseTheme, colors, radius, themeId } from '../theme';

export default function ProfileScreen() {
  const app = useApp();
  const insets = useSafeAreaInsets();
  const p = app.profile;
  const [restore, setRestore] = useState<Record<string, string> | null>(null);
  const [backupError, setBackupError] = useState('');
  const earned = app.badges.filter((b) => b.earned).length;
  const visited = [...app.visitedIds].map((id) => SPOTS_BY_ID.get(id)).filter(Boolean);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, paddingTop: insets.top + 16, paddingBottom: 40 }}>
      <View style={styles.head}>
        <Pressable onPress={() => app.push({ name: 'avatar' })} accessibilityRole="button" accessibilityLabel="Upravit postavičku">
          <AvatarView avatar={app.avatar} size={96} ring={colors.accent} />
          <View style={styles.edit}>
            <Icon name="pencil" size={14} color={colors.accentText} />
          </View>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.nick}>{p?.nickname ?? '…'}</Text>
          <Text style={styles.title}>
            Level {app.level.level} · {levelTitle(app.level.level)}
          </Text>
          <View style={{ marginTop: 8 }}>
            <ProgressBar value={app.level.progress} color={colors.xp} />
          </View>
          <Muted style={{ fontSize: 12, marginTop: 4 }}>
            {app.xp} XP · do dalšího levelu {app.level.to - app.xp} XP
          </Muted>
        </View>
      </View>
      {app.loadError && <Muted style={{ color: colors.danger, marginTop: 10 }}>{app.loadError}</Muted>}

      <View style={styles.stats}>
        <Stat icon="fire" color={colors.accent} value={app.streaks.current} label="dní v řadě" />
        <Stat icon="map-marker-check" color={colors.accent} value={app.visitedIds.size} label="hřišť" />
        <Stat icon="trophy" color={colors.gold} value={app.activity.results.filter((r) => r.verified).length} label="výsledků" />
        <Stat icon="run" color={colors.water} value={Math.floor(app.activity.runs.reduce((s, r) => s + r.distanceM, 0) / 1000)} label="km" />
      </View>
      <Muted style={{ fontSize: 12 }}>Nejdelší série: {app.streaks.best} dní</Muted>

      <SectionTitle>Kalendář</SectionTitle>
      <MonthCalendar days={app.days} />
      <Button title="Sezónní výzva" icon="flag-checkered" variant="secondary" onPress={() => app.push({ name: 'season' })} style={{ marginTop: 14 }} />

      <SectionTitle right={<Muted>{earned}/{app.badges.length}</Muted>}>Odznaky</SectionTitle>
      <View style={styles.badges}>
        {app.badges.map((b) => (
          <View key={b.id} style={[styles.badge, !b.earned && { opacity: 0.5 }]} accessibilityLabel={`${b.name}: ${b.description}${b.earned ? ', získáno' : ''}`}>
            <View style={[styles.badgeIcon, b.earned && { backgroundColor: alpha(colors.gold, 0.15), borderColor: colors.gold }]}>
              <Icon name={b.icon} size={26} color={b.earned ? colors.gold : colors.muted} />
            </View>
            <Text style={styles.badgeName} numberOfLines={1}>
              {b.name}
            </Text>
            {!b.earned && (
              <View style={{ width: '80%', marginTop: 4 }}>
                <ProgressBar value={b.progress} height={4} />
              </View>
            )}
          </View>
        ))}
      </View>

      <SectionTitle>Účet</SectionTitle>
      <Card style={{ gap: 10 }}>
        {serverDown && (
          <Muted style={{ color: colors.gold }}>Server teď neodpovídá, postup se ukládá jen v tomto telefonu. Žebříčky ostatních hráčů a e-mail zatím nejdou.</Muted>
        )}
        {p?.email ? (
          <View style={styles.row}>
            <Icon name="email-check" size={22} color={colors.accent} />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>{p.email}</Text>
              <Muted>Postup máš uložený. Přihlásíš se i na jiném telefonu.</Muted>
            </View>
          </View>
        ) : (
          <View style={styles.row}>
            <Icon name="email-alert-outline" size={22} color={colors.gold} />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Hraješ bez registrace</Text>
              <Muted>Přidej e-mail, ať o body a odznaky nepřijdeš při výměně telefonu.</Muted>
            </View>
          </View>
        )}
        <Button title={p?.email ? 'Spravovat účet' : 'Přidat e-mail / přihlásit se'} icon="account-cog" variant="secondary" small onPress={() => app.push({ name: 'account' })} disabled={!isOnline} />
        <Button title="Upravit postavičku a přezdívku" icon="account-edit" variant="secondary" small onPress={() => app.push({ name: 'avatar' })} />
      </Card>

      {canBackup && (
        <>
          <SectionTitle>Záloha</SectionTitle>
          <Muted>Postup je uložený jen v tomto telefonu. Soubor se zálohou si schovej a nahraj ho v novém telefonu. Videa v něm nejsou.</Muted>
          {restore ? (
            <Card style={{ gap: 10, marginTop: 12 }}>
              <Text style={styles.rowTitle}>Přepsat postup v tomto telefonu zálohou?</Text>
              <View style={styles.row}>
                <Button title="Nechat, jak je" variant="secondary" small onPress={() => setRestore(null)} style={{ flex: 1 }} />
                <Button
                  title="Přepsat"
                  variant="danger"
                  small
                  onPress={() => restoreBackup(restore).catch(() => { setRestore(null); setBackupError('Záloha se do telefonu nevešla. Postup zůstal, jak byl.'); })}
                  style={{ flex: 1 }}
                />
              </View>
            </Card>
          ) : (
            <View style={[styles.row, { marginTop: 12 }]}>
              <Button title="Stáhnout" accessibilityLabel="Stáhnout zálohu" icon="download" variant="secondary" small onPress={() => { setBackupError(''); downloadBackup().catch(() => setBackupError('Zálohu se nepovedlo stáhnout.')); }} style={{ flex: 1 }} />
              <Button
                title="Nahrát"
                accessibilityLabel="Nahrát zálohu"
                icon="upload"
                variant="secondary"
                small
                onPress={async () => {
                  setBackupError('');
                  const d = await pickBackup();
                  if (d === null) setBackupError('Tohle není záloha z téhle hry.');
                  else if (d) setRestore(d);
                }}
                style={{ flex: 1 }}
              />
            </View>
          )}
          {backupError !== '' && <Muted style={{ color: colors.danger, marginTop: 8 }}>{backupError}</Muted>}
        </>
      )}

      <SectionTitle>Vzhled</SectionTitle>
      <View style={styles.themes}>
        {THEMES.map((t) => {
          const p = t.palette;
          const active = t.id === themeId;
          return (
            <Pressable
              key={t.id}
              onPress={() => !active && chooseTheme(t.id)}
              style={[styles.theme, { backgroundColor: p.bg, borderColor: active ? colors.accent : p.border }, active && { borderWidth: 3 }]}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`Motiv ${t.name}`}
            >
              <View style={[styles.themeCard, { backgroundColor: p.card, borderColor: p.border }]}>
                <Text style={{ color: p.text, fontWeight: '800', fontSize: 13 }} numberOfLines={1}>
                  {t.name}
                </Text>
                <Text style={{ color: p.muted, fontSize: 11 }}>Level 4 · 320 XP</Text>
              </View>
              <View style={[styles.themeBtn, { backgroundColor: p.accent }]}>
                <Text style={{ color: p.accentText, fontWeight: '900', fontSize: 12 }}>{active ? 'Vybráno' : 'Vybrat'}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      <SectionTitle>Navštívená hřiště</SectionTitle>
      {visited.length === 0 ? (
        <Muted>Zatím žádné. Dojdi na nejbližší hřiště a udělej check-in!</Muted>
      ) : (
        visited.map((s) => (
          <Pressable key={s!.id} onPress={() => app.push({ name: 'spot', spotId: s!.id })} style={styles.visitRow} accessibilityRole="button">
            <Icon name="check-decagram" size={20} color={colors.gold} />
            <Text style={styles.rowTitle} numberOfLines={1}>
              {s!.name}
            </Text>
            <Muted>{s!.city}</Muted>
          </Pressable>
        ))
      )}
    </ScrollView>
  );
}

function Stat({ icon, color, value, label }: { icon: string; color: string; value: number; label: string }) {
  return (
    <View style={styles.stat}>
      <Icon name={icon} size={22} color={color} />
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  edit: { position: 'absolute', right: 2, bottom: 2, width: 26, height: 26, borderRadius: 13, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  nick: { color: colors.text, fontSize: 24, fontWeight: '900' },
  title: { color: colors.xp, fontSize: 14, fontWeight: '800', marginTop: 2 },
  stats: { flexDirection: 'row', gap: 8, marginTop: 20, marginBottom: 6 },
  stat: { flex: 1, backgroundColor: colors.card, borderRadius: radius.md, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  statValue: { color: colors.text, fontSize: 20, fontWeight: '900', marginTop: 4 },
  statLabel: { color: colors.muted, fontSize: 11 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  badge: { width: '30%', flexGrow: 1, alignItems: 'center', backgroundColor: colors.card, borderRadius: radius.md, padding: 10, borderWidth: 1, borderColor: colors.border },
  badgeIcon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.border },
  badgeName: { color: colors.text, fontSize: 12, fontWeight: '700', marginTop: 6 },
  row: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  rowTitle: { color: colors.text, fontSize: 15, fontWeight: '700', flexShrink: 1 },
  themes: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  theme: { width: '47%', flexGrow: 1, borderRadius: radius.md, borderWidth: 2, padding: 10, gap: 8 },
  themeCard: { borderRadius: radius.sm, borderWidth: 1, padding: 8 },
  themeBtn: { borderRadius: radius.pill, paddingVertical: 6, alignItems: 'center' },
  visitRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
});
