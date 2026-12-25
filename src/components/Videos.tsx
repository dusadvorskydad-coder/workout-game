// Videa: náhledy s přehráním a tlačítka pro nahrání.
import { useState } from 'react';
import { Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { uploadVideo } from '../lib/backend';
import { pickVideo } from '../lib/videos';
import type { Video } from '../types';
import { Button, ErrorText, Icon, Muted } from './ui';

/** Náhled videa (první snímek) s ikonou přehrání. */
function Thumb({ v, onPress, w = 120, h = 170 }: { v: Video; onPress: () => void; w?: number; h?: number }) {
  return (
    <Pressable onPress={onPress} style={[styles.thumb, { width: w, height: h }]} accessibilityRole="button" accessibilityLabel={`Přehrát video od ${v.nickname}`}>
      {Platform.OS === 'web' ? (
        // #t=0.1 donutí prohlížeč (i Safari) ukázat první snímek
        <video src={`${v.url}#t=0.1`} muted playsInline preload="metadata" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 12 } as any} />
      ) : null}
      <View style={styles.play}>
        <Icon name="play" size={26} color="#fff" />
      </View>
      <Text style={styles.thumbText} numberOfLines={1}>
        {v.nickname}
        {v.durationS ? ` · ${v.durationS} s` : ''}
      </Text>
    </Pressable>
  );
}

export function VideoPlayer({ video, onClose }: { video: Video | null; onClose: () => void }) {
  if (!video) return null;
  if (Platform.OS !== 'web') {
    Linking.openURL(video.url);
    onClose();
    return null;
  }
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modal}>
        <video src={video.url} controls autoPlay playsInline style={{ maxWidth: '100%', maxHeight: '80vh', borderRadius: 12, background: '#000' } as any} />
        <Text style={styles.caption}>
          {video.nickname}
          {video.caption ? ` · ${video.caption}` : ''}
        </Text>
        <Pressable onPress={onClose} style={styles.close} accessibilityRole="button" accessibilityLabel="Zavřít video">
          <Icon name="close" size={26} color="#fff" />
        </Pressable>
      </View>
    </Modal>
  );
}

export function VideoStrip({ videos }: { videos: Video[] }) {
  const [open, setOpen] = useState<Video | null>(null);
  if (videos.length === 0) return null;
  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
        {videos.map((v) => (
          <Thumb key={v.id} v={v} onPress={() => setOpen(v)} />
        ))}
      </ScrollView>
      <VideoPlayer video={open} onClose={() => setOpen(null)} />
    </>
  );
}

/** Tlačítka Natočit / Z galerie; po nahrání zavolá onDone. */
export function VideoUpload({
  spotId,
  challengeId,
  resultId,
  onDone,
  titles = ['Natočit video', 'Video z galerie'],
}: {
  spotId: string;
  challengeId?: string | null;
  resultId?: string | null;
  onDone: (v: Video) => void;
  titles?: [string, string];
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const go = async (camera: boolean) => {
    setError(null);
    try {
      const picked = await pickVideo(camera);
      if (!picked) return;
      setBusy(true);
      onDone(await uploadVideo({ spotId, challengeId, resultId, ...picked }));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button title={titles[0]} icon="video" variant="secondary" small onPress={() => go(true)} loading={busy} style={{ flex: 1 }} />
        <Button title={titles[1]} icon="video-plus" variant="secondary" small onPress={() => go(false)} disabled={busy} style={{ flex: 1 }} />
      </View>
      {busy && <Muted style={{ marginTop: 6, fontSize: 12 }}>Nahrávám video, chvíli to trvá…</Muted>}
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

const styles = StyleSheet.create({
  thumb: { borderRadius: 12, backgroundColor: '#000', overflow: 'hidden', justifyContent: 'center', alignItems: 'center' },
  play: { position: 'absolute', width: 46, height: 46, borderRadius: 23, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' },
  thumbText: { position: 'absolute', left: 6, right: 6, bottom: 6, color: '#fff', fontSize: 11, fontWeight: '700', textShadowColor: '#000', textShadowRadius: 4 },
  modal: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', alignItems: 'center', justifyContent: 'center', padding: 12 },
  caption: { color: '#fff', marginTop: 10, fontWeight: '700' },
  close: { position: 'absolute', top: 40, right: 16, width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
});
