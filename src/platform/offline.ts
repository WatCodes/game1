import { isNative } from './native';

/**
 * The web build's offline cache. Never in the apps: their files are already on
 * the phone, and on Android (where a service worker *can* run, unlike iOS) the
 * cache would go on serving the previous version after a store update.
 */
export function setUpOfflineCache(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  if (isNative()) {
    void navigator.serviceWorker.getRegistrations().then((all) => all.forEach((r) => void r.unregister())).catch(() => {});
    return;
  }
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL }).catch(() => {});
  });
}
