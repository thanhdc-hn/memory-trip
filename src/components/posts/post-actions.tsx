import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react';

import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { useManagePost } from '@/hooks/posts/use-manage-post';
import type { Post } from '@/services/posts.service';

import { EditPostSheet } from './edit-post-sheet';

const ITEM_CLASS =
  'flex w-full items-center gap-3 px-4 py-2.5 text-sm font-medium transition-colors';

/** Edit / delete menu for the author. The team leader can only delete. */
export function PostActions({ post, isMine }: { post: Post; isMine: boolean }) {
  const { t } = useTranslation('posts');
  const [menuOpen, setMenuOpen] = useState(false);
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const closeDialog = () => setDialog(null);
  const { update, remove } = useManagePost(post, closeDialog);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [menuOpen]);

  const openDialog = (next: 'edit' | 'delete') => {
    setMenuOpen(false);
    setDialog(next);
  };

  return (
    <div ref={menuRef} className="relative">
      <Button
        variant="ghost"
        size="icon"
        aria-label={t('actions')}
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((open) => !open)}
        className="text-text/60 h-8 w-8"
      >
        <MoreHorizontal className="h-5 w-5" />
      </Button>

      {menuOpen && (
        <div className="bg-card border-border/50 animate-in fade-in zoom-in-95 absolute right-0 bottom-full z-30 mb-1 w-36 overflow-hidden rounded-xl border-2 py-1 shadow-lg">
          {isMine && (
            <button
              onClick={() => openDialog('edit')}
              className={`${ITEM_CLASS} text-text/80 hover:bg-primary/10`}
            >
              <Pencil className="h-4 w-4" />
              {t('edit')}
            </button>
          )}
          <button
            onClick={() => openDialog('delete')}
            className={`${ITEM_CLASS} text-coral hover:bg-coral/10`}
          >
            <Trash2 className="h-4 w-4" />
            {t('delete')}
          </button>
        </div>
      )}

      {dialog === 'edit' && (
        <EditPostSheet
          post={post}
          saving={update.isPending}
          onSave={update.mutate}
          onClose={closeDialog}
        />
      )}

      <Modal
        open={dialog === 'delete'}
        onOpenChange={(open) => !open && closeDialog()}
        title={
          isMine
            ? t('deleteTitle')
            : t('deleteOtherTitle', { name: post.author_name })
        }
        description={t('deleteDescription')}
        contentClassName="sm:max-w-[400px] rounded-3xl"
      >
        <div className="flex gap-3 pt-4">
          <Button variant="outline" className="flex-1" onClick={closeDialog}>
            {t('common:cancel')}
          </Button>
          <Button
            variant="destructive"
            className="flex-1"
            disabled={remove.isPending}
            onClick={() => remove.mutate()}
          >
            {t('delete')}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
