// Pípnutí a vibrace na konci pauzy. Na webu se zvuk smí spustit až po ťuknutí (unlockSound).
import { Platform, Vibration } from 'react-native';

let ctx: AudioContext | null = null;
export function unlockSound() {
  if (Platform.OS !== 'web') return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') ctx.resume();
  } catch {}
}
export function beep(n = 1) {
  try {
    if (ctx) {
      for (let k = 0; k < n; k++) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.frequency.value = 880;
        g.gain.value = 0.3;
        o.connect(g).connect(ctx.destination);
        o.start(ctx.currentTime + k * 0.45);
        o.stop(ctx.currentTime + k * 0.45 + 0.3);
      }
    }
    Vibration.vibrate(n > 1 ? [0, 200, 100, 200] : 250);
  } catch {}
}
