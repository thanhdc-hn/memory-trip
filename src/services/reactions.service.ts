import { supabase } from '@/lib/supabase';
import { createBatcher } from '@/utils/create-batcher';
import { getUserId } from '@/utils/identity';

export interface Engagement {
  heartCount: number;
  hasHearted: boolean;
  commentCount: number;
}

interface EngagementRow {
  post_id: string;
  heart_count: number;
  has_hearted: boolean;
  comment_count: number;
}

const loadEngagement = createBatcher<Engagement>(async (postIds) => {
  const { data, error } = await supabase.rpc('get_posts_engagement', {
    p_post_ids: postIds,
    p_user_id: getUserId(),
  });
  if (error) throw error;

  return new Map(
    (data as EngagementRow[]).map((row) => [
      row.post_id,
      {
        heartCount: row.heart_count,
        hasHearted: row.has_hearted,
        commentCount: row.comment_count,
      },
    ]),
  );
});

export const reactionsService = {
  /** Calls made together (e.g. one per visible card) share a single request. */
  getEngagement: loadEngagement,

  async addReaction(postId: string, teamId: string): Promise<void> {
    const { error } = await supabase
      .from('post_reactions')
      .insert([{ post_id: postId, team_id: teamId, user_id: getUserId() }]);
    // Already hearted, e.g. from another tab.
    if (error && error.code !== '23505') throw error;
  },

  async removeReaction(postId: string): Promise<void> {
    const { error } = await supabase
      .from('post_reactions')
      .delete()
      .match({ post_id: postId, user_id: getUserId() });
    if (error) throw error;
  },
};
