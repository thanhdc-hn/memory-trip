import dayjs from 'dayjs';
import { Send, Trash2 } from 'lucide-react';

import { type FormEvent, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useInView } from 'react-intersection-observer';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { useComments } from '@/hooks/use-comments';
import { useIsMine } from '@/hooks/use-my-content';
import { useIsLeader } from '@/hooks/use-team-leader';
import { useHoldAppUpdate } from '@/lib/app-update';
import {
  COMMENT_LIMIT,
  COMMENT_MAX_LENGTH,
  type PostComment,
} from '@/services/comments.service';
import type { Post } from '@/services/posts.service';
import { getDateFormat } from '@/utils/time';

function CommentRow({
  comment,
  readOnly,
  deleting,
  onDelete,
}: {
  comment: PostComment;
  readOnly: boolean;
  deleting: boolean;
  onDelete: () => void;
}) {
  const { t, i18n } = useTranslation('timeline');
  const isMine = useIsMine(comment.id);
  const isLeader = useIsLeader();
  const [confirming, setConfirming] = useState(false);

  return (
    <li className="flex items-start gap-2">
      <div className="bg-sand/20 min-w-0 flex-1 rounded-2xl px-4 py-2">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-accent text-sm font-bold">
            @{comment.author_name}
          </span>
          <span className="text-text/50 text-xs">
            {dayjs(comment.created_at).format(
              `${getDateFormat(i18n.language)} HH:mm`,
            )}
          </span>
        </div>
        <p className="text-text text-sm break-words whitespace-pre-wrap">
          {comment.body}
        </p>
        {confirming && (
          <div className="mt-2 flex gap-2">
            <Button
              variant="destructive"
              size="sm"
              disabled={deleting}
              onClick={onDelete}
            >
              {t('comments.delete')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setConfirming(false)}
            >
              {t('common:cancel')}
            </Button>
          </div>
        )}
      </div>
      {(isMine || isLeader) && !readOnly && !confirming && (
        <Button
          variant="ghost"
          size="icon"
          aria-label={t('comments.delete')}
          disabled={deleting}
          // Asks first before removing what someone else wrote.
          onClick={isMine ? onDelete : () => setConfirming(true)}
          className="text-text/40 hover:text-coral h-8 w-8 shrink-0"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      )}
    </li>
  );
}

/**
 * Loads older comments when scrolled into view. Give it a new key per page:
 * otherwise it still counts as in view after loading and loads one page more.
 */
function LoadOlder({
  query,
  scrollBox,
}: {
  query: ReturnType<typeof useComments>['query'];
  scrollBox: HTMLElement | null;
}) {
  const { t } = useTranslation();
  // The margin only works against the box that scrolls, not the screen.
  const { ref, inView } = useInView({
    root: scrollBox,
    rootMargin: '200px 0px 0px',
  });
  const { isFetching, isFetchNextPageError, fetchNextPage } = query;

  useEffect(() => {
    // Waits for a running refresh, which loading a page would cancel.
    if (inView && !isFetching && !isFetchNextPageError) void fetchNextPage();
  }, [inView, isFetching, isFetchNextPageError, fetchNextPage]);

  return (
    <div ref={ref} className="flex justify-center pb-3">
      {isFetchNextPageError ? (
        <Button
          variant="outline"
          size="sm"
          onClick={() => void fetchNextPage()}
        >
          {t('common:retry')}
        </Button>
      ) : (
        <span className="text-text/60 text-sm">{t('common:loading')}</span>
      )}
    </div>
  );
}

/** Known refusals of `enforce_comment_rules`. */
function getAddError({ message }: Error) {
  if (message.includes('comments_too_fast')) return 'comments.tooFast';
  if (message.includes('comments_full')) return 'comments.full';
  return 'comments.failed';
}

interface CommentsSheetProps {
  post: Post;
  commentCount: number;
  readOnly: boolean;
  onClose: () => void;
}

export function CommentsSheet({
  post,
  commentCount,
  readOnly,
  onClose,
}: CommentsSheetProps) {
  const { t } = useTranslation('timeline');
  const { query, add, remove } = useComments(post, t('posts:defaultNickname'));
  const [body, setBody] = useState('');
  useHoldAppUpdate(body.length > 0);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const text = body.trim();
    if (!text || add.isPending) return;
    add.mutate(text, { onSuccess: () => setBody('') });
  };

  const [scrollBox, setScrollBox] = useState<HTMLDivElement | null>(null);
  const comments = query.data ?? [];
  const isFull = commentCount >= COMMENT_LIMIT;
  const error =
    (add.isError &&
      !isFull &&
      t(getAddError(add.error), { limit: COMMENT_LIMIT })) ||
    (remove.isError && t('comments.deleteFailed')) ||
    (query.isError && !query.data && t('comments.loadFailed'));

  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title={t('comments.title')}
      contentClassName="sm:max-w-md rounded-3xl"
    >
      <div className="space-y-4 py-4">
        {comments.length > 0 ? (
          // Reversed, so it starts at the latest comment and stays in place
          // while older ones are added above.
          <div
            ref={setScrollBox}
            className="flex max-h-[45svh] flex-col-reverse overflow-y-auto overscroll-contain"
          >
            <div>
              {query.hasNextPage && (
                <LoadOlder
                  key={comments.length}
                  query={query}
                  scrollBox={scrollBox}
                />
              )}
              <ul className="space-y-3">
                {comments.map((comment) => (
                  <CommentRow
                    key={comment.id}
                    comment={comment}
                    readOnly={readOnly}
                    deleting={remove.isPending}
                    onDelete={() => remove.mutate(comment.id)}
                  />
                ))}
              </ul>
            </div>
          </div>
        ) : (
          !query.isError && (
            <p className="text-text/60 py-6 text-center text-sm">
              {query.isPending && query.fetchStatus !== 'paused'
                ? t('common:loading')
                : t('comments.empty')}
            </p>
          )
        )}

        {error && (
          <p role="alert" className="text-coral text-center text-sm">
            {error}
          </p>
        )}

        {!readOnly && isFull && (
          <p className="text-text/60 text-center text-sm">
            {t('comments.full', { limit: COMMENT_LIMIT })}
          </p>
        )}

        {!readOnly && !isFull && (
          <form
            onSubmit={handleSubmit}
            className="bg-card sticky bottom-0 flex items-center gap-2 pt-2"
          >
            <Input
              value={body}
              maxLength={COMMENT_MAX_LENGTH}
              onChange={(e) => setBody(e.target.value)}
              placeholder={t('comments.placeholder')}
              aria-label={t('comments.placeholder')}
              className="text-[16px]"
            />
            <Button
              type="submit"
              size="icon"
              aria-label={t('comments.send')}
              disabled={!body.trim() || add.isPending}
              className="shrink-0"
            >
              <Send className="h-4 w-4" />
            </Button>
          </form>
        )}
      </div>
    </Modal>
  );
}
