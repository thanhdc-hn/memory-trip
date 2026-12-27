import { useMemo, useState } from 'react';

import { SnowCap } from '@/components/effects/snow-cap';
import { FloatingHeart } from '@/components/timeline/FloatingHeart';
import { HeartButton } from '@/components/timeline/HeartButton';
import { HeartTooltip } from '@/components/timeline/HeartTooltip';
import { PostDetailModal } from '@/components/timeline/PostDetailModal';
import { PostFooter } from '@/components/timeline/post-footer';
import { Badge } from '@/components/ui/badge';
import { ImageFrame } from '@/components/ui/image-frame';
import { usePostImageUrl } from '@/hooks/posts/use-post-image-url';
import { useEngagement } from '@/hooks/use-engagement';
import { useDoubleTap } from '@/hooks/useDoubleTap';
import type { Post, TimelineSort } from '@/services/posts.service';
import { getFrameDecoration } from '@/utils/polaroid';

interface PostCardProps {
  post: Post;
  isFirst?: boolean;
  sort: TimelineSort;
  /** Closed trips can be viewed but not changed. */
  readOnly: boolean;
}

export function PostCard({
  post,
  isFirst = false,
  sort,
  readOnly,
}: PostCardProps) {
  const isSupabasePro = import.meta.env.VITE_SUPABASE_PRO === 'true';
  const options = useMemo(
    () => ({ useTransformation: isSupabasePro }),
    [isSupabasePro],
  );
  const { imageUrl, renew } = usePostImageUrl(post, options);
  const { hasHearted, heartCount, commentCount, toggleHeart, showTooltip } =
    useEngagement(post.id, post.team_id);

  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [flyingHearts, setFlyingHearts] = useState<
    { id: number; x: number; y: number; color: string }[]
  >([]);

  const HEART_COLORS = [
    '#FF4B4B', // Red
    '#FF69B4', // HotPink
    '#FF1493', // DeepPink
    '#FF8C00', // DarkOrange
    '#FFD700', // Gold
    '#9370DB', // MediumPurple
    '#00CED1', // DarkTurquoise
    '#FF7F50', // Coral
  ];

  const onDoubleTap = useDoubleTap({
    onDoubleTap: (coords) => {
      if (!hasHearted) {
        toggleHeart();
      }
      const randomColor =
        HEART_COLORS[Math.floor(Math.random() * HEART_COLORS.length)];
      const newHeart = {
        id: Date.now(),
        x: coords.x,
        y: coords.y,
        color: randomColor,
      };
      setFlyingHearts((prev) => [...prev, newHeart]);
    },
    onSingleTap: () => {
      if (imageUrl) {
        setIsDetailOpen(true);
      }
    },
  });

  // Generate a semi-random rotation based on post ID
  const seed = parseInt(post.id.substring(0, 8), 16);
  const rotation = (seed % 6) - 3;
  const decoration = getFrameDecoration(post.id);

  return (
    <div
      data-tour={isFirst ? 'first-post' : undefined}
      className="group animate-in fade-in slide-in-from-bottom-2 duration-500"
    >
      {imageUrl && isDetailOpen && (
        <PostDetailModal
          post={post}
          imageUrl={imageUrl}
          isOpen
          onOpenChange={setIsDetailOpen}
        />
      )}
      {post.image_path ? (
        <div className="relative touch-manipulation" onClick={onDoubleTap}>
          {flyingHearts.map((heart) => (
            <FloatingHeart
              key={heart.id}
              x={heart.x}
              y={heart.y}
              color={heart.color}
              onComplete={() => {
                setFlyingHearts((prev) =>
                  prev.filter((h) => h.id !== heart.id),
                );
              }}
            />
          ))}
          <HeartTooltip show={showTooltip && isFirst} />
          <ImageFrame
            src={imageUrl}
            alt={post.caption || undefined}
            crossOrigin="anonymous"
            onImageError={renew}
            caption={post.caption || undefined}
            rotation={rotation}
            decoration={decoration}
            overlay={<SnowCap seed={seed} tilt={rotation} />}
            className="w-full cursor-pointer touch-manipulation transition-transform select-none active:scale-[0.98]"
          >
            <div className="absolute top-2 left-2">
              <Badge
                variant="nickname"
                className="bg-paper-text/10 border-none text-white shadow-sm backdrop-blur-sm"
              >
                @{post.author_name}
              </Badge>
            </div>

            <div className="absolute right-3 bottom-10">
              <HeartButton
                hasHearted={hasHearted}
                heartCount={heartCount}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleHeart();
                }}
              />
            </div>
          </ImageFrame>
        </div>
      ) : (
        <div>
          <div
            className="polaroid-frame flex aspect-square cursor-pointer touch-manipulation flex-col items-center justify-center p-6 text-center transition-transform duration-300 hover:rotate-0 active:scale-[0.98]"
            data-deco={decoration}
            style={{ transform: `rotate(${rotation}deg)` }}
            onClick={onDoubleTap}
          >
            <SnowCap seed={seed} tilt={rotation} />
            {flyingHearts.map((heart) => (
              <FloatingHeart
                key={heart.id}
                x={heart.x}
                y={heart.y}
                color={heart.color}
                onComplete={() => {
                  setFlyingHearts((prev) =>
                    prev.filter((h) => h.id !== heart.id),
                  );
                }}
              />
            ))}
            <HeartTooltip show={showTooltip && isFirst} />
            <div className="absolute top-2 left-2">
              <Badge
                variant="nickname"
                className="bg-paper-text/10 text-paper-text border-none shadow-sm backdrop-blur-sm"
              >
                @{post.author_name}
              </Badge>
            </div>
            <p className="font-handwritten text-paper-text px-4 text-xl leading-relaxed">
              {post.caption}
            </p>
            <div className="absolute right-4 bottom-12">
              <span className="text-accent text-2xl">✨</span>
            </div>

            <div className="absolute right-4 bottom-4">
              <HeartButton
                hasHearted={hasHearted}
                heartCount={heartCount}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleHeart();
                }}
              />
            </div>
          </div>
        </div>
      )}
      <PostFooter
        post={post}
        sort={sort}
        commentCount={commentCount}
        readOnly={readOnly}
      />
    </div>
  );
}
