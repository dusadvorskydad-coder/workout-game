import { useEffect } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from './src/components/ui';
import { AppProvider, useApp, type Route, type Tab } from './src/state';
import AccountScreen from './src/screens/AccountScreen';
import AddSpotScreen from './src/screens/AddSpotScreen';
import RenameSpotScreen from './src/screens/RenameSpotScreen';
import AvatarScreen from './src/screens/AvatarScreen';
import ChallengeScreen from './src/screens/ChallengeScreen';
import ChatScreen from './src/screens/ChatScreen';
import ClientsScreen, { ClientScreen } from './src/screens/ClientsScreen';
import CoachScreen from './src/screens/CoachScreen';
import ExerciseScreen from './src/screens/ExerciseScreen';
import HomeImportScreen from './src/screens/HomeImportScreen';
import HomePlanScreen from './src/screens/HomePlanScreen';
import HomeScreen from './src/screens/HomeScreen';
import HomeWorkoutScreen from './src/screens/HomeWorkoutScreen';
import IntakeScreen from './src/screens/IntakeScreen';
import MapScreen from './src/screens/MapScreen';
import NewChallengeScreen from './src/screens/NewChallengeScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import QuestsScreen from './src/screens/QuestsScreen';
import RunScreen from './src/screens/RunScreen';
import SeasonScreen from './src/screens/SeasonScreen';
import SpotScreen from './src/screens/SpotScreen';
import SpotsScreen from './src/screens/SpotsScreen';
import { colors, alpha } from './src/theme';

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'map', label: 'Mapa', icon: 'map-marker-radius' },
  { id: 'spots', label: 'Cvičení', icon: 'dumbbell' },
  { id: 'run', label: 'Běh', icon: 'run-fast' },
  { id: 'coach', label: 'Trenér', icon: 'whistle' },
  { id: 'profile', label: 'Profil', icon: 'account-circle' },
];

function RouteScreen({ route }: { route: Route }) {
  switch (route.name) {
    case 'spot':
      return <SpotScreen key={route.spotId} spotId={route.spotId} />;
    case 'challenge':
      return <ChallengeScreen spotId={route.spotId} challengeId={route.challengeId} />;
    case 'exercise':
      return <ExerciseScreen exerciseId={route.exerciseId} />;
    case 'avatar':
      return <AvatarScreen />;
    case 'account':
      return <AccountScreen />;
    case 'intake':
      return <IntakeScreen />;
    case 'chat':
      return <ChatScreen clientId={route.clientId} />;
    case 'clients':
      return <ClientsScreen />;
    case 'client':
      return <ClientScreen clientId={route.clientId} />;
    case 'newChallenge':
      return <NewChallengeScreen spotId={route.spotId} />;
    case 'addSpot':
      return <AddSpotScreen />;
    case 'quests':
      return <QuestsScreen />;
    case 'season':
      return <SeasonScreen />;
    case 'homePlan':
      return <HomePlanScreen planId={route.planId} />;
    case 'homeWorkout':
      return <HomeWorkoutScreen />;
    case 'homeImport':
      return <HomeImportScreen key={route.code} code={route.code} />;
    case 'renameSpot':
      return <RenameSpotScreen spotId={route.spotId} />;
  }
}

function Shell() {
  const app = useApp();
  const insets = useSafeAreaInsets();
  const top = app.stack[app.stack.length - 1];

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (app.stack.length === 0) return false;
      app.back();
      return true;
    });
    return () => sub.remove();
  }, [app.stack.length]);

  return (
    <View style={styles.root}>
      <StatusBar style={colors.dark ? 'light' : 'dark'} />
      <View style={{ flex: 1 }}>
        {/* Záložky zůstávají připojené, aby mapa a běžící záznam běhu nepřišly o stav. */}
        <View style={[styles.layer, app.tab !== 'map' && styles.hidden]}>
          <MapScreen />
        </View>
        <View style={[styles.layer, app.tab !== 'run' && styles.hidden]}>
          <RunScreen />
        </View>
        {app.tab === 'spots' && (
          <View style={styles.layer}>
            {app.place === 'home' ? <HomeScreen /> : <SpotsScreen />}
          </View>
        )}
        {app.tab === 'coach' && (
          <View style={styles.layer}>
            <CoachScreen />
          </View>
        )}
        {app.tab === 'profile' && (
          <View style={styles.layer}>
            <ProfileScreen />
          </View>
        )}
        {top && (
          <View style={[styles.layer, { backgroundColor: colors.bg, paddingTop: insets.top }]}>
            <RouteScreen route={top} />
          </View>
        )}
      </View>

      {!top && (
        <View style={[styles.tabs, { paddingBottom: Math.max(insets.bottom, 8) }]} accessibilityRole="tablist">
          {TABS.map((t) => {
            const active = app.tab === t.id;
            return (
              <Pressable key={t.id} onPress={() => app.goTab(t.id)} style={styles.tab} accessibilityRole="tab" accessibilityState={{ selected: active }} accessibilityLabel={t.label}>
                <View style={[styles.tabMark, active && { backgroundColor: colors.accent }]} />
                <Icon name={t.icon} size={24} color={active ? colors.accent : colors.muted} />
                <Text style={[styles.tabLabel, active && { color: colors.text }]}>{t.label}</Text>
              </Pressable>
            );
          })}
        </View>
      )}

      <View style={[styles.toasts, { bottom: insets.bottom + 88 }]} pointerEvents="none">
        {app.toasts.map((t) => (
          <View key={t.id} style={styles.toast} accessibilityLiveRegion="polite">
            {t.icon && <Icon name={t.icon} size={20} color={colors.accent} />}
            <Text style={styles.toastText}>{t.text}</Text>
            {t.xp ? <Text style={styles.toastXp}>+{t.xp} XP</Text> : null}
          </View>
        ))}
      </View>
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <Shell />
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  layer: { ...StyleSheet.absoluteFill },
  hidden: { opacity: 0, pointerEvents: 'none', zIndex: -1 },
  tabs: { flexDirection: 'row', backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 8 },
  tab: { flex: 1, alignItems: 'center', gap: 2 },
  tabMark: { position: 'absolute', top: -9, width: 36, height: 3 },
  tabLabel: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  toasts: { position: 'absolute', left: 16, right: 16, alignItems: 'center', gap: 8 },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: alpha(colors.cardAlt, 0.97),
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: colors.accent,
    maxWidth: 420,
  },
  toastText: { color: colors.text, fontWeight: '700', fontSize: 14, flexShrink: 1 },
  toastXp: { color: colors.xp, fontWeight: '900' },
});
