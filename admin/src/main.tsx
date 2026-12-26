import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { Toaster } from '@/components/ui/toaster';
import '@/i18n';

import Dashboard from './dashboard';
import './style.css';

const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false, retry: 1 } },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <main id="app">
        <Dashboard />
        <Toaster />
      </main>
    </QueryClientProvider>
  </StrictMode>,
);
