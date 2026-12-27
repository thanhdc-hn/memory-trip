import { BookHeart, FolderOpen, Lock } from 'lucide-react';

import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';

interface MemoryBookModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDownload: () => void;
}

const NOTES = [
  { key: 'content', Icon: BookHeart },
  { key: 'howToOpen', Icon: FolderOpen },
  { key: 'privacy', Icon: Lock },
] as const;

/** Says what the memory book is and how to open it before the download. */
export function MemoryBookModal({
  open,
  onOpenChange,
  onDownload,
}: MemoryBookModalProps) {
  const { t } = useTranslation('timeline');
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t('book.title')}
      description={t('book.description')}
      contentClassName="w-[calc(100vw-2rem)] max-w-sm rounded-3xl"
    >
      <ul className="space-y-4 py-2">
        {NOTES.map(({ key, Icon }) => (
          <li key={key} className="text-text flex gap-3 text-sm">
            <Icon
              className="text-accent mt-0.5 h-5 w-5 shrink-0"
              aria-hidden="true"
            />
            {t(`book.${key}`)}
          </li>
        ))}
      </ul>
      <Button
        variant="accent"
        className="mt-4 w-full"
        onClick={() => {
          onOpenChange(false);
          onDownload();
        }}
      >
        {t('book.download')}
      </Button>
    </Modal>
  );
}
