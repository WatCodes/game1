/**
 * Native shell config. The web build in `dist/` IS the app — Capacitor only
 * wraps it, so `npm run build` must run before `npx cap sync`.
 *
 * Intentionally untyped and importing nothing: @capacitor/cli is not a
 * dependency yet, and a typed import would break `npm run build` for everyone
 * until it is. Add `import type { CapacitorConfig } from '@capacitor/cli'`
 * once the packages are installed if you want the type checking.
 *
 * `appId` must match APP_ID in src/content/monetization.ts.
 * Full first-time setup (accounts, ad ids, signing): docs/NATIVE.md
 */
const config = {
  appId: 'com.watcodes.electriccats',
  appName: 'Electric Cats',
  webDir: 'dist',
  // The navy of the header (--bg), so launch never flashes another colour.
  backgroundColor: '#16244a',
  ios: {
    contentInset: 'never',
    backgroundColor: '#16244a',
  },
  android: {
    backgroundColor: '#16244a',
  },
  plugins: {
    // A purchase is finished by the game after it has paid out and saved
    // (src/platform/purchases.ts). Left on, one interrupted midway would be lost.
    NativePurchases: {
      autoFinishTransactions: false,
    },
    // Android 15 draws every app edge to edge. This hands the page its safe-area
    // insets, the same env() values iOS gives it.
    SystemBars: {
      style: 'DARK',
      initialViewportFitValueHint: 'cover',
    },
    // The header is dark, so the status bar needs LIGHT glyphs. Capacitor's
    // naming describes the background: Style.Dark means "light text, for dark
    // backgrounds". Ignored unless @capacitor/status-bar is installed
    // (it's in `npm run native:install`).
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#16244a',
      overlaysWebView: false,
    },
  },
};

export default config;
