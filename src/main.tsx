import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import App from './App';
import './i18n';
import { registerServiceWorker, watchForUpdates } from './lib/app-version';
import { persistOptions, queryClient } from './lib/query-client';
import './style.css';

if (import.meta.env.PROD) {
  registerServiceWorker();
  watchForUpdates({
    reload: () => window.location.reload(),
    loadOfflineScreens: () =>
      Promise.all([import('./views/home'), import('./views/timeline')]),
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={persistOptions}
    >
      <App />
    </PersistQueryClientProvider>
  </StrictMode>,
);
