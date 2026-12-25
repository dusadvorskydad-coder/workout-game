import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../state';
import { colors, radius } from '../theme';
import { Icon } from './ui';

/** Přepínač záložky Cvičení: venku na hřišti, nebo doma. */
export default function PlaceSwitch() {
  const app = useApp();
  return (
    <View style={styles.root} accessibilityRole="tablist">
      {([
        ['out', 'Venku', 'pine-tree'],
        ['home', 'Doma', 'home'],
      ] as const).map(([id, label, icon]) => {
        const on = app.place === id;
        return (
          <Pressable key={id} onPress={() => app.setPlace(id)} style={[styles.item, on && styles.on]} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={`Cvičit ${label.toLowerCase()}`}>
            <Icon name={icon} size={18} color={on ? colors.accentText : colors.muted} />
            <Text style={[styles.text, on && { color: colors.accentText }]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', backgroundColor: colors.cardAlt, borderRadius: radius.md, padding: 4, marginBottom: 20 },
  item: { flex: 1, minHeight: 44, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  on: { backgroundColor: colors.accent },
  text: { color: colors.text, fontSize: 16, fontWeight: '800' },
});
