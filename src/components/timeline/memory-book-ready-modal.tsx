import { Download, Share2 } from 'lucide-react';

import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import type { MemoryBook } from '@/services/memory-book.service';
import { getMobilePlatform } from '@/utils/install';

interface MemoryBookReadyModalProps {
  book: MemoryBook | null;
  onShare: (book: MemoryBook) => void;
  onDownload: (book: MemoryBook) => void;
  onClose: () => void;
}

/** Lets phone users share or download the book once it is built. */
export function MemoryBookReadyModal({
  book,
  onShare,
  onDownload,
  onClose,
}: MemoryBookReadyModalProps) {
  const { t } = useTranslation('timeline');
  if (!book) return null;
  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      keepOnOutsideClick
      title={t('book.doneTitle')}
      description={t(
        getMobilePlatform() === 'ios' ? 'book.readyIos' : 'book.readyAndroid',
      )}
      contentClassName="w-[calc(100vw-2rem)] max-w-sm rounded-3xl"
    >
      {book.missing > 0 && (
        <p className="text-coral pt-2 text-sm">
          {t('book.missingTitle', { count: book.missing })}
          <br />
          {t('book.missingDesc')}
        </p>
      )}
      <div className="mt-4 flex flex-col gap-3">
        <Button variant="accent" onClick={() => onShare(book)}>
          <Share2 className="mr-2 h-4 w-4" aria-hidden="true" />
          {t('book.share')}
        </Button>
        <Button variant="outline" onClick={() => onDownload(book)}>
          <Download className="mr-2 h-4 w-4" aria-hidden="true" />
          {t('book.download')}
        </Button>
      </div>
    </Modal>
  );
}
