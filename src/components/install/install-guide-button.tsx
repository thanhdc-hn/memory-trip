import { Smartphone } from 'lucide-react';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { getInstallPlatform } from '@/utils/install';

import { InstallGuide } from './install-guide';

/** Sits right above the settings button, on phones that run the app in a browser. */
export function InstallGuideButton() {
  const { t } = useTranslation('install');
  const [platform] = useState(getInstallPlatform);
  const [open, setOpen] = useState(false);

  if (!platform) return null;

  return (
    <>
      <span
        data-tour="install"
        data-floating
        className="fixed right-3 bottom-15 z-50 inline-flex"
      >
        <span
          className="bg-accent/50 absolute inset-0 rounded-full motion-safe:animate-ping"
          aria-hidden="true"
        />
        <Button
          variant="accent"
          size="icon"
          aria-label={t('open')}
          onClick={() => setOpen(true)}
          className="motion-safe:animate-ring relative border-2 border-white shadow-lg"
        >
          <Smartphone className="h-5 w-5" aria-hidden="true" />
        </Button>
      </span>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title={t('title')}
        description={t('description')}
        contentClassName="max-w-sm"
      >
        <InstallGuide defaultPlatform={platform} />
      </Modal>
    </>
  );
}
