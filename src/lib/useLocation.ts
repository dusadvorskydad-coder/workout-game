import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import * as Location from 'expo-location';
import type { Coords } from '../types';

export type LocationState =
  | { status: 'loading'; coords: null }
  | { status: 'denied'; coords: null }
  | { status: 'error'; coords: null }
  | { status: 'ok'; coords: Coords };

/** Sleduje polohu uživatele, dokud je komponenta zobrazená. */
export function useLocation(): LocationState & { retry: () => void } {
  const [state, setState] = useState<LocationState>({ status: 'loading', coords: null });
  const [attempt, setAttempt] = useState(0);
  const retry = () => {
    setState((prev) => (prev.status === 'ok' ? prev : { status: 'loading', coords: null }));
    setAttempt((a) => a + 1);
  };

  useEffect(() => {
    // Web: přímo přes prohlížeč, s vysokou přesností a bez starých (uložených) poloh.
    if (Platform.OS === 'web') {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        setState({ status: 'error', coords: null });
        return;
      }
      const ok = (p: GeolocationPosition) =>
        setState({ status: 'ok', coords: { lat: p.coords.latitude, lon: p.coords.longitude, accuracyM: p.coords.accuracy } });
      const fail = (e: GeolocationPositionError) => {
        if (e.code === e.PERMISSION_DENIED) setState({ status: 'denied', coords: null });
        else setState((prev) => (prev.status === 'ok' ? prev : { status: 'error', coords: null }));
      };
      const opts = { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 };
      // Rychlá první poloha, pak průběžné sledování.
      const quick = (p: GeolocationPosition) =>
        setState((prev) => (prev.status === 'ok' ? prev : { status: 'ok', coords: { lat: p.coords.latitude, lon: p.coords.longitude, accuracyM: p.coords.accuracy } }));
      navigator.geolocation.getCurrentPosition(quick, () => {}, { enableHighAccuracy: false, maximumAge: 60000, timeout: 10000 });
      const id = navigator.geolocation.watchPosition(ok, fail, opts);
      return () => navigator.geolocation.clearWatch(id);
    }
    let cancelled = false;
    let subscription: Location.LocationSubscription | null = null;

    (async () => {
      try {
        const permission = await Location.requestForegroundPermissionsAsync();
        if (cancelled) return;
        if (!permission.granted) {
          setState({ status: 'denied', coords: null });
          return;
        }
        const sub = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.High, distanceInterval: 5, timeInterval: 5000 },
          (position) => {
            setState({
              status: 'ok',
              coords: {
                lat: position.coords.latitude,
                lon: position.coords.longitude,
                accuracyM: position.coords.accuracy,
              },
            });
          },
          () => {
            setState((prev) => (prev.status === 'ok' ? prev : { status: 'error', coords: null }));
          },
        );
        if (cancelled) sub.remove();
        else subscription = sub;
      } catch {
        if (!cancelled) setState({ status: 'error', coords: null });
      }
    })();

    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, [attempt]);

  return { ...state, retry };
}
