import type { resources } from '@/i18n/resources';

export interface TutorialStep {
  id: keyof (typeof resources)['en']['tutorial']['steps'];
  /** Selector of the element to point at. The step is centered without it. */
  target?: string;
}

export const FIRST_POST = '[data-tour="first-post"]';

interface TutorialOptions {
  /** Closed trips take no new members, memories or comments. */
  closed: boolean;
  canPost: boolean;
  canInstall: boolean;
}

export function getTutorialSteps({
  closed,
  canPost,
  canInstall,
}: TutorialOptions): TutorialStep[] {
  const steps: (TutorialStep | false)[] = [
    canPost && { id: 'post', target: '[data-tour="post"]' },
    canPost && { id: 'manage' },
    { id: 'heart', target: FIRST_POST },
    {
      id: closed ? 'commentsClosed' : 'comments',
      target: `${FIRST_POST} [data-tour="comments"]`,
    },
    { id: 'sort', target: '[data-tour="sort"]' },
    !closed && { id: 'share', target: '[data-tour="share"]' },
    { id: 'menu', target: '[data-tour="menu"]' },
    { id: 'settings', target: '[data-tour="settings"]' },
    canInstall && { id: 'install', target: '[data-tour="install"]' },
  ];
  return steps.filter((step) => step !== false);
}
