import { supabase } from '@/lib/supabase';

export interface Post {
  id: string;
  team_id: string;
  author_name: string;
  caption: string | null;
  image_path: string | null;
  created_at: string;
  /** When the moment happened: photo date if known, otherwise posting time. */
  taken_at: string;
  location: string | null;
}

export type NewPost = Omit<Post, 'created_at'>;

export type PostEdit = Pick<Post, 'caption' | 'location' | 'taken_at'>;

/** Column the timeline is ordered by. */
export type TimelineSort = 'created_at' | 'taken_at';

export interface PostCursor {
  value: string;
  id: string;
}

export interface PostPage {
  posts: Post[];
  nextCursor: PostCursor | null;
}

export interface TeamChange {
  table: 'posts' | 'post_reactions' | 'post_comments';
  op: 'INSERT' | 'UPDATE' | 'DELETE';
  post_id: string;
}

export const POSTS_PAGE_SIZE = 10;

export const postsService = {
  /**
   * Newest first. Uses a cursor instead of an offset so posts added meanwhile
   * cannot shift the pages.
   */
  async getPosts(
    teamId: string,
    sort: TimelineSort,
    cursor: PostCursor | null,
  ): Promise<PostPage> {
    let query = supabase
      .from('posts')
      .select('*')
      .eq('team_id', teamId)
      .order(sort, { ascending: false })
      .order('id', { ascending: false })
      .limit(POSTS_PAGE_SIZE);

    if (cursor) {
      query = query.or(
        `${sort}.lt."${cursor.value}",and(${sort}.eq."${cursor.value}",id.lt.${cursor.id})`,
      );
    }

    const { data, error } = await query;
    if (error) throw error;

    const posts: Post[] = data ?? [];
    const last = posts.at(-1);
    return {
      posts,
      nextCursor:
        last && posts.length === POSTS_PAGE_SIZE
          ? { value: last[sort], id: last.id }
          : null,
    };
  },

  async getPost(id: string): Promise<Post | null> {
    const { data, error } = await supabase
      .from('posts')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;
    return data;
  },

  /** Safe to retry: a post that was already saved counts as success. */
  async createPost(post: NewPost): Promise<void> {
    const { error } = await supabase.from('posts').insert([post]);
    if (error && error.code !== '23505') throw error;
  },

  async updatePost(id: string, edit: PostEdit): Promise<Post> {
    const { data, error } = await supabase.rpc('update_post', {
      p_post_id: id,
      p_caption: edit.caption,
      p_location: edit.location,
      p_taken_at: edit.taken_at,
    });
    if (error) throw error;
    return data as Post;
  },

  async deletePost(id: string): Promise<void> {
    const { error } = await supabase.rpc('delete_post', { p_post_id: id });
    if (error) throw error;
  },

  /** Ids of the posts and comments created on this device. */
  async getMyContentIds(): Promise<string[]> {
    const { data, error } = await supabase.rpc('get_my_content_ids');
    if (error) throw error;
    return data ?? [];
  },

  /** Returns an unsubscribe function. */
  subscribeToChanges(
    teamId: string,
    onChange: (change: TeamChange) => void,
    onReconnect: () => void,
  ): () => void {
    let wasConnected = false;
    const channel = supabase
      .channel(`timeline:${teamId}`)
      .on('broadcast', { event: 'change' }, ({ payload }) =>
        onChange(payload as TeamChange),
      )
      .subscribe((status) => {
        if (status !== 'SUBSCRIBED') return;
        if (wasConnected) onReconnect();
        wasConnected = true;
      });

    return () => void supabase.removeChannel(channel);
  },
};
