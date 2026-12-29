import type { TimelineSort } from '@/services/posts.service';

export const queryKeys = {
  currentTeam: ['current-team'] as const,
  teamMembers: ['team-members'] as const,
  teamStats: (teamId: string) => ['team-stats', teamId] as const,
  timelines: (teamId: string) => ['timeline', teamId] as const,
  timeline: (teamId: string, sort: TimelineSort) =>
    ['timeline', teamId, sort] as const,
  allEngagement: ['engagement'] as const,
  engagement: (postId: string) => ['engagement', postId] as const,
  // Not 'comments': older versions saved a plain list under that key.
  comments: (postId: string) => ['comment-pages', postId] as const,
  myContent: ['my-content'] as const,
  image: (path: string, variant: string) => ['image', path, variant] as const,
};
