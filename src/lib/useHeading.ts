import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import * as Location from 'expo-location';

/**
 * Směr, kterým je telefon natočený (0 = sever), nebo null, když kompas není.
 * Na iPhonu v prohlížeči je potřeba povolení, které jde vyžádat jen po klepnutí:
 * na to slouží vrácená funkce enable().
 */
export function useHeading(): { heading: number | null; needsPermission: boolean; enable: () => void } {
  const [heading, setHeading] = useState<number | null>(null);
  const [needsPermission, setNeedsPermission] = useState(false);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'web') {
      let sub: Location.LocationSubscription | null = null;
      let cancelled = false;
      Location.watchHeadingAsync((h) => {
        const v = h.trueHeading >= 0 ? h.trueHeading : h.magHeading;
        setHeading(Math.round(v));
      })
        .then((s) => (cancelled ? s.remove() : (sub = s)))
        .catch(() => {});
      return () => {
        cancelled = true;
        sub?.remove();
      };
    }
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) return;
    const DOE = (window as any).DeviceOrientationEvent;
    if (typeof DOE.requestPermission === 'function' && !enabled) {
      setNeedsPermission(true);
      return;
    }
    let last = 0;
    const onOrientation = (e: any) => {
      let h: number | null = null;
      if (typeof e.webkitCompassHeading === 'number') h = e.webkitCompassHeading;
      else if (e.absolute && typeof e.alpha === 'number') h = 360 - e.alpha;
      if (h == null) return;
      const now = Date.now();
      if (now - last < 100) return;
      last = now;
      setHeading(Math.round(((h % 360) + 360) % 360));
    };
    const absolute = 'ondeviceorientationabsolute' in window;
    const event = absolute ? 'deviceorientationabsolute' : 'deviceorientation';
    window.addEventListener(event, onOrientation, true);
    return () => window.removeEventListener(event, onOrientation, true);
  }, [enabled]);

  const enable = useCallback(() => {
    const DOE = (globalThis as any).DeviceOrientationEvent;
    if (DOE && typeof DOE.requestPermission === 'function') {
      DOE.requestPermission()
        .then((state: string) => {
          if (state === 'granted') {
            setNeedsPermission(false);
            setEnabled(true);
          }
        })
        .catch(() => {});
    }
  }, []);

  return { heading, needsPermission, enable };
}
