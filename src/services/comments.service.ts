import { supabase } from '@/lib/supabase';

export interface PostComment {
  id: string;
  post_id: string;
  team_id: string;
  author_name: string;
  body: string;
  created_at: string;
}

export interface CommentPage {
  /** Newest first. */
  comments: PostComment[];
  nextCursor: { value: string; id: string } | null;
}

export const COMMENT_MAX_LENGTH = 300;
/** Per memory, enforced by `enforce_comment_rules` in the database. */
export const COMMENT_LIMIT = 200;
export const COMMENTS_PAGE_SIZE = 20;

// The server returns at most 1000 rows per request.
const PAGE_SIZE = 1000;

export const commentsService = {
  async getComments(
    postId: string,
    cursor: CommentPage['nextCursor'],
  ): Promise<CommentPage> {
    let query = supabase
      .from('post_comments')
      .select('*')
      .eq('post_id', postId)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(COMMENTS_PAGE_SIZE);

    if (cursor) {
      query = query.or(
        `created_at.lt."${cursor.value}",and(created_at.eq."${cursor.value}",id.lt.${cursor.id})`,
      );
    }

    const { data, error } = await query;
    if (error) throw error;

    const comments: PostComment[] = data ?? [];
    const last = comments.at(-1);
    return {
      comments,
      nextCursor:
        last && comments.length === COMMENTS_PAGE_SIZE
          ? { value: last.created_at, id: last.id }
          : null,
    };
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
