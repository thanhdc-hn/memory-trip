import React from 'react';
import { useTranslation } from 'react-i18next';

import { Modal } from '@/components/ui/modal';
import { useHoldAppUpdate } from '@/lib/app-update';

import { CreatePostForm } from './CreatePostForm';

interface CreatePostSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  teamId: string;
  remaining?: number;
  onSuccess?: () => void;
}

export const CreatePostSheet: React.FC<CreatePostSheetProps> = ({
  open,
  onOpenChange,
  teamId,
  remaining,
  onSuccess,
}) => {
  const { t } = useTranslation('posts');
  useHoldAppUpdate(open);

  const onCreatePostSuccess = () => {
    onOpenChange(false);
    onSuccess?.();
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t('sheetTitle')}
      description={t('sheetDescription')}
      contentClassName="sm:max-w-md rounded-3xl"
    >
      <div className="py-4">
        <CreatePostForm
          teamId={teamId}
          remaining={remaining}
          onSuccess={onCreatePostSuccess}
        />
      </div>
    </Modal>
  );
};
