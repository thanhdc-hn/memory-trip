import { CloudUpload, RotateCw, Trash2 } from 'lucide-react';

import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import type { OutboxItem } from '@/features/outbox/outbox-db';
import { useOutboxStore } from '@/features/outbox/outbox-store';
import { useObjectUrl } from '@/hooks/use-object-url';
import { useOnline } from '@/hooks/use-online';
import { cn } from '@/lib/utils';

/** A memory saved on this device that the server does not have yet. */
export function PendingPostCard({
  item,
  sending,
}: {
  item: OutboxItem;
  sending: boolean;
}) {
  const { t } = useTranslation('timeline');
  const online = useOnline();
  const retry = useOutboxStore((s) => s.retry);
  const discard = useOutboxStore((s) => s.discard);
  const imageUrl = useObjectUrl(item.image);
  const failed = item.status === 'failed';

  const status = failed
    ? t('pending.failed')
    : sending
      ? t('pending.sending')
      : online
        ? t('pending.waiting')
        : t('pending.offline');

  return (
    <div className="bg-card border-border/50 flex items-center gap-3 rounded-2xl border-2 p-3">
      {imageUrl ? (
        <img
          src={imageUrl}
          alt=""
          className="h-14 w-14 shrink-0 rounded-xl object-cover"
        />
      ) : (
        <CloudUpload className="text-primary h-8 w-8 shrink-0" />
      )}
      <div className="min-w-0 flex-1">
        {item.caption && (
          <p className="font-handwritten text-text-h truncate text-lg">
            {item.caption}
          </p>
        )}
        <p
          className={cn('text-sm', failed ? 'text-coral' : 'text-text/60')}
          role="status"
        >
          {status}
        </p>
      </div>
      {sending ? (
        <div className="border-primary h-5 w-5 shrink-0 animate-spin rounded-full border-3 border-t-transparent" />
      ) : (
        <div className="flex shrink-0">
          {failed && (
            <Button
              variant="ghost"
              size="icon"
              aria-label={t('common:retry')}
              onClick={() => void retry(item.id)}
            >
              <RotateCw className="h-4 w-4" />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            aria-label={t('pending.discard')}
            onClick={() => void discard(item.id)}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
