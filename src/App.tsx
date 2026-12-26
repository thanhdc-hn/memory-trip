import { type FC } from 'react';
import { RouterProvider } from 'react-router-dom';

import { InstallGuideButton } from '@/components/install/install-guide-button';
import { SettingsButton } from '@/components/settings/settings-button';
import { ThemeProvider } from '@/components/theme/theme-provider';
import { Toaster } from '@/components/ui/toaster';

import router from './routes';

const App: FC = () => {
  return (
    <ThemeProvider>
      <main id="app">
        <RouterProvider router={router} />
        <InstallGuideButton />
        <SettingsButton />
        <Toaster />
      </main>
    </ThemeProvider>
  );
};

export default App;
