import dayjs from 'dayjs';
import { Send, Trash2 } from 'lucide-react';

import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { useComments } from '@/hooks/use-comments';
import { useIsMine } from '@/hooks/use-my-content';
import { useHoldAppUpdate } from '@/lib/app-update';
import {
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
      </div>
      {isMine && !readOnly && (
        <Button
          variant="ghost"
          size="icon"
          aria-label={t('comments.delete')}
          disabled={deleting}
          onClick={onDelete}
          className="text-text/40 hover:text-coral h-8 w-8 shrink-0"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      )}
    </li>
  );
}

interface CommentsSheetProps {
  post: Post;
  readOnly: boolean;
  onClose: () => void;
}

export function CommentsSheet({ post, readOnly, onClose }: CommentsSheetProps) {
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

  const comments = query.data ?? [];
  const error =
    (add.isError && t('comments.failed')) ||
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

        {!readOnly && (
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
