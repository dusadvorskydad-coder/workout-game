import { useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Avatar3D from '../components/Avatar3D';
import type { Avatar3DHandle } from '../components/Avatar3D.types';
import AvatarView from '../components/AvatarView';
import Header from '../components/Header';
import { Button, Card, Chip, ErrorText, Muted } from '../components/ui';
import { EXTRAS, REWARD_EXTRA, HAIR_COLORS, HAIR_STYLES, SHIRTS, SKINS } from '../lib/avatar';
import { saveProfile, uploadAvatarImage } from '../lib/backend';
import { analyzePhoto } from '../lib/photoAvatar';
import { pickPhoto } from '../lib/photos';
import { useApp } from '../state';
import { colors, radius } from '../theme';
import type { Avatar } from '../types';

export default function AvatarScreen() {
  const app = useApp();
  const [avatar, setAvatar] = useState<Avatar>(app.avatar);
  const [nickname, setNickname] = useState(app.profile?.nickname ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof Avatar, v: number) => setAvatar((a) => ({ ...a, [k]: v }));
  // 3D postava z fotky (jen web).
  const [face, setFace] = useState<string | null>(null);
  const [use3d, setUse3d] = useState(!!app.avatar.photo);
  const [busy, setBusy] = useState(false);
  const model = useRef<Avatar3DHandle>(null);
  const web = Platform.OS === 'web';

  const fromPhoto = async (camera: boolean) => {
    setError(null);
    try {
      const uri = await pickPhoto(camera);
      if (!uri) return;
      setBusy(true);
      const result = await analyzePhoto(uri);
      if (!result) return;
      setFace(result.face);
      setAvatar((a) => ({ ...a, skin: result.skin, hairColor: result.hairColor, shirt: result.shirt }));
      setUse3d(true);
    } catch (e: any) {
      setError(e.message ?? 'Fotku se nepodařilo zpracovat.');
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      let photo: string | null = null;
      if (use3d) {
        // Bez nové fotky zůstává dosavadní obrázek postavy.
        const keepOld = !face && app.avatar.photo;
        const shot = keepOld ? null : model.current?.snapshot();
        photo = shot ? await uploadAvatarImage(shot) : (app.avatar.photo ?? null);
      }
      await saveProfile({ avatar: { ...avatar, photo }, nickname: nickname !== app.profile?.nickname ? nickname : undefined });
      await app.refresh();
      app.toast('Uloženo', { icon: 'check' });
      app.back();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Postavička" onBack={app.back} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <View style={{ alignItems: 'center', marginVertical: 10 }}>
          {web && use3d && !face && app.avatar.photo ? (
            <AvatarView avatar={app.avatar} size={170} ring={colors.accent} />
          ) : web && use3d ? (
            <>
              <Avatar3D ref={model} avatar={avatar} face={face} size={260} />
              <Muted style={{ fontSize: 12 }}>Otáčej postavou tažením prstu.</Muted>
            </>
          ) : (
            <AvatarView avatar={{ ...avatar, photo: null }} size={150} ring={colors.accent} />
          )}
        </View>

        {web && (
          <Card style={{ gap: 10 }}>
            <Text style={styles.cardTitle}>3D postava z fotky</Text>
            <Muted>Vyfoť se zepředu (selfie, obličej uprostřed). Obličej dáme na 3D postavu a podle fotky nastavíme pleť, vlasy a tričko.</Muted>
            <View style={styles.row}>
              <Button title="Vyfotit se" icon="camera" small onPress={() => fromPhoto(true)} loading={busy} style={{ flex: 1 }} />
              <Button title="Z galerie" icon="image" small variant="secondary" onPress={() => fromPhoto(false)} style={{ flex: 1 }} />
            </View>
            <View style={styles.row}>
              <Chip label="3D postava" icon="rotate-3d-variant" active={use3d} onPress={() => setUse3d(true)} />
              <Chip label="Kreslená" icon="emoticon-outline" active={!use3d} onPress={() => setUse3d(false)} />
            </View>
            {use3d && !face && app.avatar.photo && <Muted style={{ fontSize: 12 }}>Fotka se neukládá, jen obrázek postavy. Pro nový obličej nahraj fotku znovu.</Muted>}
          </Card>
        )}
        <Text style={styles.label}>Přezdívka</Text>
        <TextInput value={nickname} onChangeText={setNickname} maxLength={20} style={styles.input} accessibilityLabel="Přezdívka" />
        <Swatches label="Pleť" colors={SKINS} value={avatar.skin} onChange={(v) => set('skin', v)} />
        <Text style={styles.label}>Účes</Text>
        <View style={styles.row}>
          {HAIR_STYLES.map((h, i) => (
            <Chip key={h} label={h} active={avatar.hair === i} onPress={() => set('hair', i)} />
          ))}
        </View>
        <Swatches label="Barva vlasů" colors={HAIR_COLORS} value={avatar.hairColor} onChange={(v) => set('hairColor', v)} />
        <Swatches label="Tričko" colors={SHIRTS} value={avatar.shirt} onChange={(v) => set('shirt', v)} />
        <Text style={styles.label}>Doplněk</Text>
        <View style={styles.row}>
          {EXTRAS.map((h, i) => (
            <Chip key={h} label={h} icon={i === REWARD_EXTRA && !app.challengesDone ? 'lock' : undefined} active={avatar.extra === i} onPress={() => (i === REWARD_EXTRA && !app.challengesDone ? app.toast('Čepici získáš za sezónní výzvu', { icon: 'lock' }) : set('extra', i))} />
          ))}
        </View>
        <Button title="Uložit" icon="check" onPress={save} loading={saving} style={{ marginTop: 24 }} />
        <ErrorText>{error}</ErrorText>
      </ScrollView>
    </View>
  );
}

function Swatches({ label, colors: list, value, onChange }: { label: string; colors: string[]; value: number; onChange: (v: number) => void }) {
  return (
    <>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row}>
        {list.map((c, i) => (
          <Pressable
            key={c}
            onPress={() => onChange(i)}
            style={[styles.swatch, { backgroundColor: c }, value === i && styles.swatchActive]}
            accessibilityRole="button"
            accessibilityLabel={`${label} ${i + 1}`}
            accessibilityState={{ selected: value === i }}
          />
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  cardTitle: { color: colors.text, fontSize: 17, fontWeight: '800' },
  label: { color: colors.text, fontWeight: '800', marginTop: 18, marginBottom: 8 },
  input: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, color: colors.text, fontSize: 16, padding: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  swatch: { width: 40, height: 40, borderRadius: 20, borderWidth: 2, borderColor: colors.border },
  swatchActive: { borderColor: colors.accent, borderWidth: 4 },
});
