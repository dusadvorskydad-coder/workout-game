import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, alpha } from '../theme';
import { Icon } from './ui';

export default function Header({ title, onBack, transparent }: { title?: string; onBack: () => void; transparent?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.root,
        { paddingTop: insets.top + 6 },
        transparent ? styles.transparent : { backgroundColor: colors.bg, borderBottomColor: colors.border, borderBottomWidth: 1 },
      ]}
    >
      <Pressable onPress={onBack} style={styles.back} hitSlop={8} accessibilityRole="button" accessibilityLabel="Zpět">
        <Icon name="arrow-left" size={24} />
      </Pressable>
      {title ? (
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingBottom: 8, zIndex: 10 },
  transparent: { position: 'absolute', left: 0, right: 0, top: 0 },
  back: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: alpha(colors.bg, 0.75) },
  title: { color: colors.text, fontSize: 18, fontWeight: '800', marginLeft: 8, flex: 1 },
});
