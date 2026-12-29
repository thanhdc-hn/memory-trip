import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { mockAllIsIntersecting } from 'react-intersection-observer/test-utils';

import i18n from '@/i18n';
import {
  COMMENT_LIMIT,
  type CommentPage,
  commentsService,
} from '@/services/comments.service';
import type { Post } from '@/services/posts.service';
import { queryKeys } from '@/utils/query-keys';

import { CommentsSheet } from './comments-sheet';

const date = '2026-12-01T00:00:00Z';
const post = { id: 'p1', team_id: 't1' } as Post;
const comment = (id: string) => ({
  id,
  post_id: 'p1',
  team_id: 't1',
  author_name: 'Binh',
  body: `Comment ${id}`,
  created_at: date,
});
const cursor = { value: date, id: '2' };

const getComments = vi.spyOn(commentsService, 'getComments');
const addComment = vi.spyOn(commentsService, 'addComment');
const deleteComment = vi.spyOn(commentsService, 'deleteComment');

const bodies = () =>
  screen.getAllByText(/^Comment \d$/).map((el) => el.textContent);
const click = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name }));

async function renderSheet({
  isLeader = false,
  mine = [] as string[],
  count = 3,
} = {}) {
  const client = new QueryClient();
  client.setQueryData(queryKeys.currentTeam, { is_leader: isLeader });
  client.setQueryData(queryKeys.myContent, mine);
  render(
    <QueryClientProvider client={client}>
      <CommentsSheet
        post={post}
        commentCount={count}
        readOnly={false}
        onClose={vi.fn()}
      />
    </QueryClientProvider>,
  );
  await screen.findByText('Comment 3');
}

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage('en');
  getComments.mockImplementation(
    async (_, from): Promise<CommentPage> =>
      from
        ? { comments: [comment('1')], nextCursor: null }
        : { comments: [comment('3'), comment('2')], nextCursor: cursor },
  );
});

describe('CommentsSheet', () => {
  it('loads older comments only when scrolled up to them', async () => {
    await renderSheet();
    expect(bodies()).toEqual(['Comment 2', 'Comment 3']);
    expect(getComments).toHaveBeenCalledTimes(1);

    mockAllIsIntersecting(true);
    await screen.findByText('Comment 1');
    expect(bodies()).toEqual(['Comment 1', 'Comment 2', 'Comment 3']);
    expect(getComments).toHaveBeenLastCalledWith('p1', cursor);
  });

  it('loads one page at a time', async () => {
    getComments.mockImplementation(async (_, from) => ({
      comments: [comment(from ? '2' : '3')],
      nextCursor: cursor,
    }));
    await renderSheet();
    mockAllIsIntersecting(true);
    await screen.findByText('Comment 2');
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(getComments).toHaveBeenCalledTimes(2);
  });

  it('lets members delete only their own comments', async () => {
    deleteComment.mockResolvedValue();
    await renderSheet({ mine: ['3'] });
    click('Delete comment');
    await waitFor(() => expect(deleteComment.mock.calls[0][0]).toBe('3'));
  });

  it('asks the leader before deleting what someone else wrote', async () => {
    deleteComment.mockResolvedValue();
    await renderSheet({ isLeader: true, mine: ['2'] });
    fireEvent.click(
      screen.getAllByRole('button', { name: 'Delete comment' })[1],
    );
    expect(deleteComment).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getAllByRole('button', { name: 'Delete comment' })[1],
    );
    await waitFor(() => expect(deleteComment.mock.calls[0][0]).toBe('3'));
  });

  it('says why a comment was refused, and keeps the text', async () => {
    addComment.mockRejectedValue(new Error('comments_too_fast'));
    await renderSheet();
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'hi' } });
    click('Send');
    expect(await screen.findByRole('alert')).toHaveTextContent(/too quickly/);
    expect(input).toHaveValue('hi');
  });

  it('replaces the form when the memory is full', async () => {
    await renderSheet({ count: COMMENT_LIMIT });
    expect(screen.getByText(/limit of 200 comments/)).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).toBeNull();
  });
});
