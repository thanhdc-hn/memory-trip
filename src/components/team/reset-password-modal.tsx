import { useTranslation } from 'react-i18next';

import { Modal } from '@/components/ui/modal';

import { PasswordForm } from './password-form';

const stayOpen = () => {};

/** Cannot be dismissed: nobody new can join until the leader has chosen. */
export function ResetPasswordModal({ open }: { open: boolean }) {
  const { t } = useTranslation('team');
  return (
    <Modal
      open={open}
      onOpenChange={stayOpen}
      hideClose
      title={t('password.resetTitle')}
      description={t('password.resetDescription')}
      contentClassName="w-[calc(100vw-2rem)] max-w-sm rounded-3xl"
    >
      <PasswordForm onDone={stayOpen} />
    </Modal>
  );
}
