import * as DialogPrimitives from '@radix-ui/react-dialog';

import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { usePrefersReducedMotion } from '@/components/effects/use-prefers-reduced-motion';
import { Button } from '@/components/ui/button';
import { useHoldAppUpdate } from '@/lib/app-update';
import { cn } from '@/lib/utils';
import { EXPORT_MAX_SELECTION } from '@/utils/constants';

import { FIRST_POST, MENU_PANEL, type TutorialStep } from './tutorial-steps';

const MARGIN = 16;
const GAP = 12;
const SPOTLIGHT_PADDING = 6;

interface Layout {
  spotlight: {
    top: number;
    left: number;
    width: number;
    height: number;
  } | null;
  card: { top: number; left: number };
}

const findTarget = ({ target }: TutorialStep) =>
  target ? document.querySelector(target) : null;

function scrollToStep(step: TutorialStep, behavior: ScrollBehavior) {
  const target = findTarget(step);
  const post = target?.closest(FIRST_POST);
  let top = 0;
  if (target && post) {
    const { bottom, height } = target.getBoundingClientRect();
    // Pages with a header that stays in view set a scroll margin on the post.
    const margin = parseFloat(getComputedStyle(post).scrollMarginTop) || MARGIN;
    top = post.getBoundingClientRect().top - margin;
    if (height < window.innerHeight)
      top = Math.max(top, bottom + MARGIN - window.innerHeight);
    top += window.scrollY;
  }
  window.scrollTo({ top, behavior });
}

/** Short screens show only part of the menu during the tour. */
function scrollMenuToStep(step: TutorialStep) {
  const target = findTarget(step);
  const panel = target?.closest(MENU_PANEL);
  if (!(target instanceof HTMLElement) || !panel) return;
  panel.scrollTop =
    target.offsetTop - (panel.clientHeight - target.offsetHeight) / 2;
}

function getLayout(step: TutorialStep, card: HTMLElement): Layout {
  const { clientWidth: viewWidth } = document.documentElement;
  const viewHeight = window.innerHeight;
  const { offsetWidth: width, offsetHeight: height } = card;
  const rect = findTarget(step)?.getBoundingClientRect();

  if (!rect)
    return {
      spotlight: null,
      card: {
        top: Math.round((viewHeight - height) / 2),
        left: Math.round((viewWidth - width) / 2),
      },
    };

  const spotlight = {
    top: Math.round(rect.top - SPOTLIGHT_PADDING),
    left: Math.round(rect.left - SPOTLIGHT_PADDING),
    width: Math.round(rect.width + SPOTLIGHT_PADDING * 2),
    height: Math.round(rect.height + SPOTLIGHT_PADDING * 2),
  };
  const lowest = viewHeight - height - MARGIN;
  // Keeps the whole menu in view, not just the item.
  const panel = step.inMenu
    ? document.querySelector(MENU_PANEL)?.getBoundingClientRect()
    : undefined;
  const below = (panel?.bottom ?? spotlight.top + spotlight.height) + GAP;
  const above = (panel?.top ?? spotlight.top) - GAP - height;
  // Covers the end of the target when neither side has room.
  const top = below <= lowest ? below : above >= MARGIN ? above : lowest;
  const left = rect.left + rect.width / 2 - width / 2;

  return {
    spotlight,
    card: {
      top: Math.round(top),
      left: Math.round(
        Math.max(MARGIN, Math.min(left, viewWidth - width - MARGIN)),
      ),
    },
  };
}

interface TutorialTourProps {
  steps: TutorialStep[];
  onClose: (reachedEnd: boolean) => void;
  /** Opens or closes the header menu for the steps inside it. Must be stable. */
  onMenuOpenChange?: (open: boolean) => void;
}

/** Points at the real buttons of the page, one step at a time. */
export function TutorialTour({
  steps,
  onClose,
  onMenuOpenChange,
}: TutorialTourProps) {
  const { t } = useTranslation('tutorial');
  const reducedMotion = usePrefersReducedMotion();
  const [index, setIndex] = useState(0);
  const [layout, setLayout] = useState<Layout | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const step = steps[index];
  const isLast = index === steps.length - 1;

  const inMenu = !!step.inMenu;

  useHoldAppUpdate(true);

  useEffect(() => {
    if (!inMenu) return;
    onMenuOpenChange?.(true);
    return () => onMenuOpenChange?.(false);
  }, [inMenu, onMenuOpenChange]);

  useEffect(() => {
    scrollToStep(step, reducedMotion ? 'auto' : 'smooth');
  }, [step, reducedMotion]);

  // Checked on every frame: the target moves with the scroll, the sliding
  // header and photos or new memories that load in.
  useEffect(() => {
    let frame = requestAnimationFrame(function track() {
      if (cardRef.current) {
        scrollMenuToStep(step);
        const next = getLayout(step, cardRef.current);
        setLayout((current) =>
          JSON.stringify(current) === JSON.stringify(next) ? current : next,
        );
      }
      frame = requestAnimationFrame(track);
    });
    return () => cancelAnimationFrame(frame);
  }, [step]);

  return (
    <DialogPrimitives.Root open onOpenChange={() => onClose(isLast)}>
      <DialogPrimitives.Portal>
        <DialogPrimitives.Overlay
          data-tutorial
          className={cn(
            'fixed inset-0 z-50 overflow-hidden',
            !layout?.spotlight && 'bg-black/60',
          )}
        >
          {layout?.spotlight && (
            <div
              className="absolute rounded-3xl shadow-[0_0_0_9999px_rgb(0_0_0/0.6)] ring-2 ring-white"
              style={layout.spotlight}
            />
          )}
        </DialogPrimitives.Overlay>
        <DialogPrimitives.Content
          ref={cardRef}
          className={cn(
            'bg-card border-border fixed z-50 w-[min(22rem,calc(100vw-2rem))] rounded-3xl border-2 p-5 shadow-lg focus:outline-none',
            !layout && 'opacity-0',
          )}
          style={layout?.card}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            nextRef.current?.focus();
          }}
          onInteractOutside={(e) => e.preventDefault()}
        >
          <div aria-live="polite">
            <p className="text-text/60 text-xs font-medium">
              {t('progress', { current: index + 1, total: steps.length })}
            </p>
            <DialogPrimitives.Title className="text-text-h mt-1 text-lg leading-snug font-bold">
              {t(`steps.${step.id}.title`)}
            </DialogPrimitives.Title>
            <DialogPrimitives.Description className="text-text mt-1 text-sm leading-relaxed">
              {t(`steps.${step.id}.body`, { max: EXPORT_MAX_SELECTION })}
            </DialogPrimitives.Description>
          </div>

          <div className="mt-4 flex items-center gap-2">
            {!isLast && (
              <Button
                variant="ghost"
                className="-ml-3 px-3"
                onClick={() => onClose(false)}
              >
                {t('skip')}
              </Button>
            )}
            <div className="ml-auto flex gap-2">
              {index > 0 && (
                <Button
                  variant="outline"
                  className="px-4"
                  onClick={() => setIndex(index - 1)}
                >
                  {t('back')}
                </Button>
              )}
              <Button
                ref={nextRef}
                variant="accent"
                className="px-5"
                onClick={() => (isLast ? onClose(true) : setIndex(index + 1))}
              >
                {t(isLast ? 'done' : 'next')}
              </Button>
            </div>
          </div>
        </DialogPrimitives.Content>
      </DialogPrimitives.Portal>
    </DialogPrimitives.Root>
  );
}
