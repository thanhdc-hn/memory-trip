import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { ZipPhase } from '@/hooks/use-photo-zip';
import { useToast } from '@/hooks/use-toast';
import { useHoldAppUpdate } from '@/lib/app-update';
import {
  type MemoryBook,
  createMemoryBook,
} from '@/services/memory-book.service';
import type { PublicTeam } from '@/services/public-team.service';
import type { ZipProgress } from '@/services/zip.service';
import { downloadBlob } from '@/utils/download-blob';
import { getMobilePlatform } from '@/utils/install';

const canShareBook = ({ file }: MemoryBook) =>
  getMobilePlatform() !== null && !!navigator.canShare?.({ files: [file] });

/**
 * Builds the memory book. Computers download it right away. Phones that can
 * share files keep it in `ready`, because the share sheet needs a new tap.
 */
export function useMemoryBook() {
  const { t } = useTranslation('timeline');
  const { toast } = useToast();
  const [phase, setPhase] = useState<ZipPhase>('idle');
  const [progress, setProgress] = useState<ZipProgress | null>(null);
  const [ready, setReady] = useState<MemoryBook | null>(null);
  const runningRef = useRef(false);
  useHoldAppUpdate(phase !== 'idle' || ready !== null);

  const save = useCallback(
    ({ file, missing }: MemoryBook) => {
      downloadBlob(file, file.name);
      setReady(null);
      toast(
        missing > 0
          ? {
              title: t('book.missingTitle', { count: missing }),
              description: t('book.missingDesc'),
            }
          : { title: t('book.doneTitle'), description: t('book.doneDesc') },
      );
    },
    [t, toast],
  );

  const start = useCallback(
    async (team: PublicTeam | null) => {
      if (!team || runningRef.current) return;
      runningRef.current = true;
      setPhase('preparing');
      try {
        const book = await createMemoryBook(team, (next) => {
          setPhase('zipping');
          setProgress(next);
        });
        if (!book) toast({ title: t('book.empty') });
        else if (canShareBook(book)) setReady(book);
        else save(book);
      } catch (err) {
        console.error('Memory book failed:', err);
        toast({
          title: t('book.failedTitle'),
          description: t('book.failedDesc'),
        });
      } finally {
        runningRef.current = false;
        setPhase('idle');
        setProgress(null);
      }
    },
    [save, t, toast],
  );

  /** The book stays in `ready`, so it can be both sent and saved. */
  const share = useCallback(
    async (book: MemoryBook) => {
      try {
        await navigator.share({ files: [book.file] });
      } catch (err) {
        // Closed by the user, or tapped twice.
        const { name } = err as Error;
        if (name === 'AbortError' || name === 'InvalidStateError') return;
        // Browsers refuse to share very large files.
        console.error('Share failed, falling back to download:', err);
        save(book);
      }
    },
    [save],
  );

  const discard = useCallback(() => setReady(null), []);

  return {
    active: phase !== 'idle',
    phase,
    progress,
    ready,
    start,
    save,
    share,
    discard,
  };
}
