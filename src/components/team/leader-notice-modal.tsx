import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';

interface LeaderNoticeModalProps {
  open: boolean;
  onClose: () => void;
}

export function LeaderNoticeModal({ open, onClose }: LeaderNoticeModalProps) {
  const { t } = useTranslation('team');
  return (
    <Modal
      open={open}
      onOpenChange={onClose}
      title={t('notice.title')}
      description={t('notice.description')}
      contentClassName="w-[calc(100vw-2rem)] max-w-sm rounded-3xl"
    >
      <div className="text-text space-y-4 pt-3 text-sm">
        <ul className="list-disc space-y-1 pl-5">
          <li>{t('notice.password')}</li>
          <li>{t('notice.delete')}</li>
          <li>{t('notice.transfer')}</li>
        </ul>
        <p>{t('notice.where')}</p>
        <Button className="w-full" onClick={onClose}>
          {t('notice.ok')}
        </Button>
      </div>
    </Modal>
  );
}
