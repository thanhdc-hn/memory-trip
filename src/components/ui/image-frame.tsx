import {
  type HTMLAttributes,
  type ReactNode,
  forwardRef,
  useState,
} from 'react';

import { cn } from '@/lib/utils';
import type { FrameDecoration } from '@/utils/polaroid';

interface ImageFrameProps extends HTMLAttributes<HTMLDivElement> {
  /** Shows a placeholder while `null`. */
  src: string | null;
  alt?: string;
  caption?: string;
  rotation?: number;
  /** Corner decoration: washi tape or the mood's emoji sticker. */
  decoration?: FrameDecoration | 'none';
  crossOrigin?: 'anonymous';
  onImageError?: () => void;
  /** Drawn on the frame itself; `children` go inside the photo. */
  overlay?: ReactNode;
}

const ImageFrame = forwardRef<HTMLDivElement, ImageFrameProps>(
  (
    {
      className,
      src,
      alt,
      caption,
      rotation = 0,
      decoration = 'tape',
      crossOrigin,
      onImageError,
      overlay,
      children,
      ...props
    },
    ref,
  ) => {
    const [loaded, setLoaded] = useState(false);
    return (
      <div
        ref={ref}
        className={cn(
          'polaroid-frame inline-block p-3 pb-10 transition-transform duration-300 hover:rotate-0',
          className,
        )}
        data-deco={decoration}
        style={{ transform: `rotate(${rotation}deg)` }}
        {...props}
      >
        {overlay}
        <div className="bg-sand/20 relative aspect-square overflow-hidden rounded-sm">
          {!loaded && (
            <div className="bg-sand/20 absolute inset-0 animate-pulse" />
          )}
          {src && (
            <img
              // Must come before src to apply to the request.
              crossOrigin={crossOrigin}
              src={src}
              alt={alt}
              loading="lazy"
              ref={(node) => {
                if (node?.complete) setLoaded(true);
              }}
              onLoad={() => setLoaded(true)}
              onError={onImageError}
              className={cn(
                'h-full w-full object-cover transition-opacity duration-500',
                loaded ? 'opacity-100' : 'opacity-0',
              )}
            />
          )}
          {children}
        </div>
        {caption && (
          <div className="font-handwritten text-paper-text mt-3 px-2 text-center text-lg">
            {caption}
          </div>
        )}
      </div>
    );
  },
);
ImageFrame.displayName = 'ImageFrame';

export { ImageFrame };
