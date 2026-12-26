import dayjs from 'dayjs';
import { Download } from 'lucide-react';

import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { URL_PATH } from '@/utils/constants';
import { getDateFormat } from '@/utils/time';

interface ClosureWarningModalProps {
  open: boolean;
  closeAt: string;
  onClose: () => void;
}

export function ClosureWarningModal({
  open,
  closeAt,
  onClose,
}: ClosureWarningModalProps) {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation('timeline');

  return (
    <Modal
      open={open}
      onOpenChange={onClose}
      title={t('closure.title')}
      description={t('closure.description', {
        date: dayjs(closeAt).format(getDateFormat(i18n.language)),
      })}
      contentClassName="sm:max-w-[425px]"
    >
      <div className="flex justify-center py-6 text-6xl">📦</div>
      <Button
        className="w-full gap-2"
        onClick={() => {
          onClose();
          navigate(URL_PATH.EXPORT);
        }}
      >
        <Download className="h-4 w-4" />
        {t('closure.export')}
      </Button>
    </Modal>
  );
}
