import dayjs from 'dayjs';

import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { PostCard } from '@/components/timeline/PostCard';
import { Divider } from '@/components/ui/divider';
import type { Post, TimelineSort } from '@/services/posts.service';
import { getDateFormat } from '@/utils/time';

interface TimelineDaysProps {
  posts: Post[];
  sort: TimelineSort;
  readOnly: boolean;
}

/** Posts under a heading for each day. */
export function TimelineDays({ posts, sort, readOnly }: TimelineDaysProps) {
  const { i18n } = useTranslation();

  const dayGroups = useMemo(() => {
    const groups: { day: string; posts: Post[] }[] = [];
    for (const post of posts) {
      const day = dayjs(post[sort]).format(getDateFormat(i18n.language));
      const last = groups[groups.length - 1];
      if (last && last.day === day) last.posts.push(post);
      else groups.push({ day, posts: [post] });
    }
    return groups;
  }, [posts, sort, i18n.language]);

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 space-y-8 duration-700">
      {dayGroups.map((group) => (
        <section key={group.day} className="space-y-6">
          <div className="flex items-center gap-3">
            <span className="font-handwritten text-text-h text-2xl">
              {group.day}
            </span>
            <Divider variant="dashed" className="flex-1" />
          </div>
          <div className="grid grid-cols-1 gap-8">
            {group.posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                isFirst={post.id === posts[0]?.id}
                sort={sort}
                readOnly={readOnly}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
