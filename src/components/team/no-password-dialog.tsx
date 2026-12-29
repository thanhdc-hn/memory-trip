import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';

interface NoPasswordDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}

/** Warns before a team is left open to anyone with the invite link. */
export function NoPasswordDialog({
  open,
  onOpenChange,
  onConfirm,
}: NoPasswordDialogProps) {
  const { t } = useTranslation('team');
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t('noPassword.title')}
      description={t('noPassword.description')}
      contentClassName="w-[calc(100vw-2rem)] max-w-sm rounded-3xl"
    >
      <div className="flex flex-col gap-3 pt-4">
        <Button onClick={() => onOpenChange(false)}>
          {t('noPassword.goBack')}
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            onOpenChange(false);
            onConfirm();
          }}
        >
          {t('noPassword.confirm')}
        </Button>
      </div>
    </Modal>
  );
}
