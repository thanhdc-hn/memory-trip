import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useTooltipState } from '@/hooks/use-tooltip-state';
import { offlineQuery } from '@/lib/query-client';
import {
  type Engagement,
  reactionsService,
} from '@/services/reactions.service';
import { STORAGE_KEY } from '@/utils/constants';
import { queryKeys } from '@/utils/query-keys';

const EMPTY: Engagement = { heartCount: 0, hasHearted: false, commentCount: 0 };

/** Hearts and comment count, shared by every view showing the same post. */
export function useEngagement(postId: string, teamId: string) {
  const client = useQueryClient();
  const queryKey = queryKeys.engagement(postId);
  const { showTooltip, dismiss } = useTooltipState(STORAGE_KEY.HEART_TOOLTIP);

  const { data = EMPTY } = useQuery({
    ...offlineQuery,
    queryKey,
    queryFn: () => reactionsService.getEngagement(postId),
    staleTime: 30_000,
  });

  const { mutate } = useMutation({
    // Runs quick repeated taps in order.
    scope: { id: `heart-${postId}` },
    mutationFn: (hearted: boolean) =>
      hearted
        ? reactionsService.addReaction(postId, teamId)
        : reactionsService.removeReaction(postId),
    onMutate: async (hearted) => {
      await client.cancelQueries({ queryKey });
      client.setQueryData<Engagement>(queryKey, (current = EMPTY) =>
        current.hasHearted === hearted
          ? current
          : {
              ...current,
              hasHearted: hearted,
              heartCount: Math.max(0, current.heartCount + (hearted ? 1 : -1)),
            },
      );
    },
    onError: (err) => console.error('Failed to update heart:', err),
    // Also corrects the optimistic value after an error.
    onSettled: () => client.invalidateQueries({ queryKey }),
  });

  return {
    ...data,
    toggleHeart: () => {
      if (!data.hasHearted) dismiss();
      mutate(!data.hasHearted);
    },
    showTooltip,
  };
}
