import { nativePlugin, platformName } from './native';

interface AppPlugin {
  addListener(event: 'backButton', cb: () => void): Promise<{ remove: () => Promise<void> }>;
  minimizeApp(): Promise<void>;
}

/**
 * Android's back gesture: closes whatever is on top, and leaves the app when
 * nothing is. Left alone, Capacitor only walks browser history, of which this
 * game has none, so back would do nothing at all.
 *
 * Returns a cleanup. No-op anywhere else.
 */
export function onBackButton(): () => void {
  if (platformName() !== 'android') return () => {};
  const app = nativePlugin<AppPlugin>('App');
  let remove: (() => void) | undefined;
  void app
    ?.addListener('backButton', () => {
      const open = [...document.querySelectorAll<HTMLElement>('[role="dialog"]')].pop();
      if (!open) return void app.minimizeApp().catch(() => {});
      const close = open.querySelector<HTMLButtonElement>('button[aria-label^="Close"]');
      if (close) close.click();
      else window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    })
    .then((h) => {
      remove = () => void h.remove();
    })
    .catch(() => {});
  return () => remove?.();
}
