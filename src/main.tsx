import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './ui/App';
import { setUpOfflineCache } from './platform/offline';

/**
 * Fonts are BUNDLED, not fetched: launched without a signal, a native app that
 * pulls its faces from Google falls back to system type and loses its look.
 * Local files also mean no third-party request on cold start, which keeps the
 * privacy policy honest. Latin subset only, and only the weights in use.
 *   Bagel Fat One — titles, buttons and the big readout
 *   Nunito 700/800/900 — everything you read, and small numbers
 */
import '@fontsource/bagel-fat-one/latin-400.css';
import '@fontsource/nunito/latin-700.css';
import '@fontsource/nunito/latin-800.css';
import '@fontsource/nunito/latin-900.css';

import './ui/theme/index.css';

setUpOfflineCache();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
