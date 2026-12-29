import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useInView } from 'react-intersection-observer';

import { UploadFabButton } from '@/components/memory/upload-fab-button';
import { CreatePostSheet } from '@/components/posts/CreatePostSheet';
import { LeaderNoticeModal } from '@/components/team/leader-notice-modal';
import { ResetPasswordModal } from '@/components/team/reset-password-modal';
import { ClosureWarningModal } from '@/components/timeline/ClosureWarningModal';
import { EmptyTimelineState } from '@/components/timeline/EmptyTimelineState';
import { NewMemoriesPill } from '@/components/timeline/NewMemoriesPill';
import { PostSkeleton } from '@/components/timeline/PostSkeleton';
import { PullToRefresh } from '@/components/timeline/PullToRefresh';
import { ScrollToTopButton } from '@/components/timeline/ScrollToTopButton';
import { TimelineHeader } from '@/components/timeline/TimelineHeader';
import { PendingPostCard } from '@/components/timeline/pending-post-card';
import { TimelineDays } from '@/components/timeline/timeline-days';
import { TimelineSortToggle } from '@/components/timeline/timeline-sort-toggle';
import { TimelineTutorial } from '@/components/tutorial/timeline-tutorial';
import { Button } from '@/components/ui/button';
import { useOutbox } from '@/features/outbox/use-outbox';
import { useClosureWarning } from '@/hooks/use-closure-warning';
import { useCurrentTeam } from '@/hooks/use-current-team';
import { useOnline } from '@/hooks/use-online';
import { useLeaderNotice } from '@/hooks/use-team-leader';
import { useTeamStats } from '@/hooks/use-team-stats';
import { useTimeline } from '@/hooks/use-timeline';
import type { TimelineSort } from '@/services/posts.service';
import { isReadOnly } from '@/services/public-team.service';
import { POST_WAIT_TIME, STORAGE_KEY } from '@/utils/constants';
import storage from '@/utils/storage';
import { formatCooldown } from '@/utils/time';

export default function TimelinePage() {
  const {
    team,
    loading: teamLoading,
    unavailable,
    retry: retryTeam,
  } = useCurrentTeam();
  const { t } = useTranslation('timeline');
  const online = useOnline();
  const stats = useTeamStats(team?.id || null);
  const { items: pendingItems, sendingId } = useOutbox(team?.id || null);
  const [sort, setSort] = useState<TimelineSort>(() =>
    storage.get(STORAGE_KEY.TIMELINE_SORT) === 'taken_at'
      ? 'taken_at'
      : 'created_at',
  );
  const remaining = team?.post_limit
    ? team.post_limit - (stats?.memory_count ?? 0) - pendingItems.length
    : Infinity;
  const limitReached =
    !!team?.post_limit && !!stats && stats.memory_count >= team.post_limit;
  const readOnly = !team || isReadOnly(team);
  const canPost = !!team && !team.is_locked && remaining > 0;
  const {
    posts,
    loading: postsLoading,
    failed: postsFailed,
    isLoadingMore,
    loadMoreFailed,
    hasMore,
    loadMore,
    refresh,
    newPostsCount,
    resetNewPostsCount,
  } = useTimeline(team?.id || null, sort);

  const { ref, inView } = useInView({
    threshold: 0,
    rootMargin: '100px',
  });

  useEffect(() => {
    if (inView && hasMore && !isLoadingMore && !loadMoreFailed) {
      void loadMore();
    }
  }, [inView, hasMore, isLoadingMore, loadMoreFailed, loadMore]);

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY === 0) {
        resetNewPostsCount();
      }
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, [resetNewPostsCount]);

  const closureWarning = useClosureWarning(team);
  const leaderNotice = useLeaderNotice(team);
  // Saving needs a connection, so memories stay readable without one.
  const mustSetPassword =
    online && !readOnly && !!team.is_leader && !!team.password_pending;
  const [tutorialRunning, setTutorialRunning] = useState(false);
  const [tutorialMenuOpen, setTutorialMenuOpen] = useState(false);
  const [showCreateSheet, setShowCreateSheet] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;

    const timer = setInterval(() => {
      setCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);

    return () => clearInterval(timer);
  }, [cooldown]);

  const handlePostSuccess = useCallback(() => {
    setCooldown(Math.floor(POST_WAIT_TIME / 1000));
  }, []);

  const handleCreatePost = () => {
    if (!canPost) return;
    setShowCreateSheet(true);
  };

  const handleShowNewMemories = useCallback(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    resetNewPostsCount();
  }, [resetNewPostsCount]);

  const handleSortChange = (next: TimelineSort) => {
    storage.set(STORAGE_KEY.TIMELINE_SORT, next);
    setSort(next);
    resetNewPostsCount();
  };

  const isUnavailable = unavailable || (!!team && postsFailed);
  const loading = teamLoading || postsLoading;

  return (
    <div className="bg-surface flex min-h-screen flex-col items-center">
      <TimelineHeader
        team={team}
        onOpenTutorial={() => setTutorialRunning(true)}
        tutorialMenuOpen={tutorialMenuOpen}
      />

      {/* One at a time, most urgent first. */}
      <ResetPasswordModal
        open={mustSetPassword && !tutorialRunning && !showCreateSheet}
      />

      <LeaderNoticeModal
        open={
          leaderNotice.open &&
          !mustSetPassword &&
          !tutorialRunning &&
          !showCreateSheet
        }
        onClose={leaderNotice.dismiss}
      />

      {team?.close_at && (
        <ClosureWarningModal
          open={closureWarning.open && !mustSetPassword && !leaderNotice.open}
          closeAt={team.close_at}
          onClose={closureWarning.dismiss}
        />
      )}

      <TimelineTutorial
        ready={
          !loading &&
          !isUnavailable &&
          !mustSetPassword &&
          !leaderNotice.open &&
          !closureWarning.open &&
          !showCreateSheet
        }
        running={tutorialRunning}
        onRunningChange={setTutorialRunning}
        onMenuOpenChange={setTutorialMenuOpen}
        locked={!!team?.is_locked}
        readOnly={readOnly}
        isLeader={!!team?.is_leader}
        canPost={canPost}
      />

      <NewMemoriesPill count={newPostsCount} onClick={handleShowNewMemories} />

      <PullToRefresh
        onRefresh={refresh}
        className="flex w-full max-w-2xl flex-1 flex-col"
      >
        <main className="w-full flex-1 px-4 py-8">
          {team?.is_locked && (
            <div className="animate-in fade-in slide-in-from-top-4 mb-6 duration-500">
              <div className="bg-primary/10 rounded-2xl p-4 text-center">
                <p className="text-primary font-medium">
                  {t(readOnly ? 'closed' : 'locked')}
                </p>
              </div>
            </div>
          )}

          {!team?.is_locked && limitReached && (
            <div className="animate-in fade-in slide-in-from-top-4 mb-6 duration-500">
              <div className="bg-primary/10 rounded-2xl p-4 text-center">
                <p className="text-primary font-medium">
                  {t('limitReached', { count: team!.post_limit! })}
                </p>
              </div>
            </div>
          )}

          {!online && !isUnavailable && (
            <p
              role="status"
              className="bg-sand/20 text-text mb-6 rounded-2xl p-3 text-center text-sm"
            >
              {t('offline')}
            </p>
          )}

          {pendingItems.length > 0 && (
            <section className="mb-8 space-y-3" aria-label={t('pending.title')}>
              {pendingItems.map((item) => (
                <PendingPostCard
                  key={item.id}
                  item={item}
                  sending={sendingId === item.id}
                />
              ))}
            </section>
          )}

          {posts.length > 0 && (
            <TimelineSortToggle value={sort} onChange={handleSortChange} />
          )}

          {isUnavailable ? (
            <div className="space-y-4 py-16 text-center">
              <p className="text-text">{t('unavailable')}</p>
              <Button onClick={() => void (team ? refresh() : retryTeam())}>
                {t('common:retry')}
              </Button>
            </div>
          ) : loading ? (
            <div className="grid grid-cols-1 gap-6">
              {[1, 2, 3].map((i) => (
                <PostSkeleton key={i} />
              ))}
            </div>
          ) : posts.length > 0 ? (
            <>
              <TimelineDays posts={posts} sort={sort} readOnly={readOnly} />

              {(hasMore || isLoadingMore) && (
                <div ref={ref} className="mt-8 flex justify-center py-4">
                  {isLoadingMore ? (
                    <div className="flex flex-col items-center gap-2">
                      <div className="border-primary h-8 w-8 animate-spin rounded-full border-4 border-t-transparent" />
                      <p className="text-muted-foreground text-sm font-medium">
                        {t('loadingMore')}
                      </p>
                    </div>
                  ) : loadMoreFailed ? (
                    <Button variant="outline" onClick={() => void loadMore()}>
                      {t('common:retry')}
                    </Button>
                  ) : (
                    <div className="h-8" /> // Invisible trigger
                  )}
                </div>
              )}
            </>
          ) : (
            pendingItems.length === 0 && <EmptyTimelineState />
          )}
        </main>
      </PullToRefresh>

      {canPost ? (
        <UploadFabButton
          label={
            cooldown > 0
              ? t('fab.cooldown', { time: formatCooldown(cooldown) })
              : t('fab.share')
          }
          onClick={handleCreatePost}
          disabled={cooldown > 0}
          loading={cooldown > 0}
          className="shadow-sticker"
        />
      ) : (
        <div className="h-24" />
      )}

      <CreatePostSheet
        open={showCreateSheet}
        onOpenChange={setShowCreateSheet}
        teamId={team?.id || ''}
        remaining={remaining}
        onSuccess={handlePostSuccess}
      />

      <ScrollToTopButton newPostsCount={newPostsCount} />
    </div>
  );
}
