import dayjs from 'dayjs';
import { MapPin, MessageCircle } from 'lucide-react';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PostActions } from '@/components/posts/post-actions';
import { useIsMine } from '@/hooks/use-my-content';
import { useIsLeader } from '@/hooks/use-team-leader';
import type { Post, TimelineSort } from '@/services/posts.service';
import { getDateFormat } from '@/utils/time';

import { CommentsSheet } from './comments-sheet';

interface PostFooterProps {
  post: Post;
  sort: TimelineSort;
  commentCount: number;
  readOnly: boolean;
}

export function PostFooter({
  post,
  sort,
  commentCount,
  readOnly,
}: PostFooterProps) {
  const { t, i18n } = useTranslation('timeline');
  const [showComments, setShowComments] = useState(false);
  const isMine = useIsMine(post.id);
  const isLeader = useIsLeader();
  // The day heading shows the posting day, so point out older photos.
  const isOlderPhoto =
    sort === 'created_at' &&
    !dayjs(post.taken_at).isSame(post.created_at, 'day');

  return (
    <div className="px-2 pt-3">
      <div className="flex items-center gap-2">
        <button
          data-tour="comments"
          onClick={() => setShowComments(true)}
          className="text-text/70 hover:text-primary font-rounded flex items-center gap-1.5 py-1 text-sm font-medium transition-colors"
        >
          <MessageCircle className="h-4 w-4" />
          {t('comments.open', { count: commentCount })}
        </button>
        <span className="text-text/70 font-rounded ml-auto text-lg">
          {dayjs(post[sort]).format('HH:mm')}
        </span>
        {(isMine || isLeader) && !readOnly && (
          <PostActions post={post} isMine={isMine} />
        )}
      </div>

      {(post.location || isOlderPhoto) && (
        <div className="text-text/60 flex flex-wrap items-center gap-x-3 text-sm">
          {post.location && (
            <span className="flex min-w-0 items-center gap-1">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{post.location}</span>
            </span>
          )}
          {isOlderPhoto && (
            <span>
              {t('takenOn', {
                date: dayjs(post.taken_at).format(getDateFormat(i18n.language)),
              })}
            </span>
          )}
        </div>
      )}

      {showComments && (
        <CommentsSheet
          post={post}
          commentCount={commentCount}
          readOnly={readOnly}
          onClose={() => setShowComments(false)}
        />
      )}
    </div>
  );
}
