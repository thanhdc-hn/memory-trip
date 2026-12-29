import { Crown, KeyRound } from 'lucide-react';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';

import { PasswordForm } from './password-form';
import { TransferForm } from './transfer-form';

type View = 'menu' | 'password' | 'transfer';

/** What only the leader can do. Render it only while open. */
export function ManageTeamModal({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation('team');
  const [view, setView] = useState<View>('menu');
  const texts = {
    menu: [t('manage.title'), t('manage.description')],
    password: [t('password.changeTitle'), t('password.changeDescription')],
    transfer: [t('transfer.title'), t('transfer.description')],
  }[view];

  return (
    <Modal
      open
      onOpenChange={onClose}
      title={texts[0]}
      description={texts[1]}
      contentClassName="w-[calc(100vw-2rem)] max-w-sm rounded-3xl"
    >
      {view === 'menu' && (
        <div className="flex flex-col gap-3 pt-4">
          <Button
            variant="outline"
            className="justify-start gap-3 px-5"
            onClick={() => setView('password')}
          >
            <KeyRound className="h-4 w-4 shrink-0" />
            {t('manage.password')}
          </Button>
          <Button
            variant="outline"
            className="justify-start gap-3 px-5"
            onClick={() => setView('transfer')}
          >
            <Crown className="h-4 w-4 shrink-0" />
            {t('manage.transfer')}
          </Button>
        </div>
      )}
      {view === 'password' && <PasswordForm onDone={onClose} />}
      {view === 'transfer' && <TransferForm onDone={onClose} />}
    </Modal>
  );
}
