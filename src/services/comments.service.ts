import { supabase } from '@/lib/supabase';

export interface PostComment {
  id: string;
  post_id: string;
  team_id: string;
  author_name: string;
  body: string;
  created_at: string;
}

export const COMMENT_MAX_LENGTH = 300;

// The server returns at most 1000 rows per request.
const PAGE_SIZE = 1000;

export const commentsService = {
  async getComments(postId: string): Promise<PostComment[]> {
    const { data, error } = await supabase
      .from('post_comments')
      .select('*')
      .eq('post_id', postId)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return data ?? [];
  },

  /** Every comment of the trip, oldest first. */
  async getTeamComments(teamId: string): Promise<PostComment[]> {
    const all: PostComment[] = [];
    for (;;) {
      const { data, error } = await supabase
        .from('post_comments')
        .select('*')
        .eq('team_id', teamId)
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .range(all.length, all.length + PAGE_SIZE - 1);
      if (error) throw error;
      all.push(...(data ?? []));
      if (!data || data.length < PAGE_SIZE) return all;
    }
  },

  async addComment(
    comment: Omit<PostComment, 'id' | 'created_at'>,
  ): Promise<PostComment> {
    const { data, error } = await supabase
      .from('post_comments')
      .insert([comment])
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async deleteComment(id: string): Promise<void> {
    const { error } = await supabase.rpc('delete_comment', {
      p_comment_id: id,
    });
    if (error) throw error;
  },
};
