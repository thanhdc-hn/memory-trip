import dayjs from 'dayjs';
import { Download, X } from 'lucide-react';

import { useTranslation } from 'react-i18next';

import { HeartButton } from '@/components/timeline/HeartButton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useEngagement } from '@/hooks/use-engagement';
import { useToast } from '@/hooks/use-toast';
import { useDoubleTap } from '@/hooks/useDoubleTap';
import { fetchBlob } from '@/services/export.service';
import type { Post } from '@/services/posts.service';
import { slugify } from '@/utils/slugify';
import { getDateFormat } from '@/utils/time';

interface PostDetailModalProps {
  post: Post;
  imageUrl: string;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PostDetailModal({
  post,
  imageUrl,
  isOpen,
  onOpenChange,
}: PostDetailModalProps) {
  const { t, i18n } = useTranslation('timeline');
  const { toast } = useToast();
  const formattedDate = dayjs(post.taken_at).format(
    `${getDateFormat(i18n.language)} · HH:mm`,
  );
  const { hasHearted, heartCount, toggleHeart } = useEngagement(
    post.id,
    post.team_id,
  );

  const onDoubleTap = useDoubleTap({
    onDoubleTap: () => {
      if (!hasHearted) toggleHeart();
    },
  });

  const handleDownload = async () => {
    try {
      const blob = await fetchBlob(imageUrl);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `memory-trip-${slugify(post.author_name) || 'memory'}-${post.id.substring(0, 8)}.webp`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Download failed:', error);
      toast({ title: t('detail.downloadFailed'), variant: 'destructive' });
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl border-none bg-transparent p-0 shadow-none sm:rounded-none">
        <DialogHeader className="sr-only">
          <DialogTitle>{t('detail.title')}</DialogTitle>
        </DialogHeader>

        <div className="relative flex h-[90vh] w-full flex-col items-center justify-center overflow-hidden">
          {/* Controls */}
          <div className="absolute top-4 right-4 z-50 flex gap-2">
            <Button
              variant="secondary"
              size="icon"
              onClick={handleDownload}
              className="border-none bg-black/20 text-white backdrop-blur-md hover:bg-black/40"
              title={t('detail.download')}
              aria-label={t('detail.download')}
            >
              <Download className="h-5 w-5" />
            </Button>
            <Button
              variant="secondary"
              size="icon"
              onClick={() => onOpenChange(false)}
              className="border-none bg-black/20 text-white backdrop-blur-md hover:bg-black/40"
              title={t('common:close')}
              aria-label={t('common:close')}
            >
              <X className="h-5 w-5" />
            </Button>
          </div>

          {/* Metadata Top */}
          <div className="pointer-events-none absolute top-4 left-4 z-50 flex flex-col gap-1">
            <Badge
              variant="nickname"
              className="w-fit border-none bg-black/40 text-white shadow-sm backdrop-blur-md"
            >
              @{post.author_name}
            </Badge>
            <div className="w-fit rounded-md bg-black/40 px-2 py-0.5 backdrop-blur-md">
              <span className="font-rounded text-xs text-white">
                {formattedDate}
              </span>
            </div>
          </div>

          {/* Image Container */}
          <div
            className="flex h-full w-full items-center justify-center overflow-hidden p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) onOpenChange(false);
            }}
          >
            <div className="relative flex max-w-full flex-col items-center">
              <div
                className="relative cursor-pointer touch-manipulation"
                onClick={onDoubleTap}
              >
                <img
                  crossOrigin="anonymous"
                  src={imageUrl}
                  alt={post.caption || t('detail.imageAlt')}
                  className="max-h-[70vh] w-auto rounded-lg shadow-2xl"
                  draggable={false}
                />

                <div className="absolute right-4 bottom-4">
                  <HeartButton
                    hasHearted={hasHearted}
                    heartCount={heartCount}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleHeart();
                    }}
                    className="border-none bg-black/20 text-white backdrop-blur-md hover:bg-black/40"
                  />
                </div>
              </div>

              {post.caption && (
                <div className="font-handwritten pointer-events-auto mt-6 max-h-[30vh] max-w-lg scrollbar-thin scrollbar-thumb-white/20 scrollbar-track-transparent overflow-y-auto rounded-lg bg-black/40 p-6 text-center text-2xl text-white backdrop-blur-sm select-text">
                  {post.caption}
                </div>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
