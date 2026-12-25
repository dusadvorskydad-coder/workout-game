// Odkaz z hráčovy appky nese tréninky za #import=. Zůstává v adrese až do potvrzení nebo zrušení.
import { Platform } from 'react-native';

const TAG = '#import=';
const web = Platform.OS === 'web' && typeof window !== 'undefined';

export const importCode = () => (web && window.location.hash.startsWith(TAG) ? window.location.hash.slice(TAG.length) : null);
export function clearImportLink() {
  if (importCode() != null) window.history.replaceState(null, '', window.location.pathname);
}
export function onImportLink(cb: (code: string) => void): () => void {
  if (!web) return () => {};
  const run = () => {
    const c = importCode();
    if (c) cb(c);
  };
  run();
  window.addEventListener('hashchange', run);
  return () => window.removeEventListener('hashchange', run);
}
