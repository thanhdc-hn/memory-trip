import type { resources } from '@/i18n/resources';

export interface TutorialStep {
  id: keyof (typeof resources)['en']['tutorial']['steps'];
  /** Selector of the element to point at. The step is centered without it. */
  target?: string;
  /** Whether the header menu has to be open. */
  inMenu?: boolean;
}

export const FIRST_POST = '[data-tour="first-post"]';
export const MENU_PANEL = '[data-tour-panel]';

interface TutorialOptions {
  /** Takes no new members or memories. */
  locked: boolean;
  /** Closed trips take no comments or changes either. */
  readOnly: boolean;
  canPost: boolean;
  isLeader: boolean;
  canInstall: boolean;
}

export function getTutorialSteps({
  locked,
  readOnly,
  canPost,
  isLeader,
  canInstall,
}: TutorialOptions): TutorialStep[] {
  const steps: (TutorialStep | false)[] = [
    canPost && { id: 'post', target: '[data-tour="post"]' },
    canPost && { id: 'manage' },
    { id: 'heart', target: FIRST_POST },
    {
      id: readOnly ? 'commentsClosed' : 'comments',
      target: `${FIRST_POST} [data-tour="comments"]`,
    },
    { id: 'sort', target: '[data-tour="sort"]' },
    !locked && { id: 'share', target: '[data-tour="share"]' },
    { id: 'menuExport', target: '[data-tour="menu-export"]', inMenu: true },
    { id: 'menuBook', target: '[data-tour="menu-book"]', inMenu: true },
    { id: 'menuPhotos', target: '[data-tour="menu-photos"]', inMenu: true },
    isLeader &&
      !readOnly && {
        id: 'menuManage',
        target: '[data-tour="menu-manage"]',
        inMenu: true,
      },
    { id: 'menuTutorial', target: '[data-tour="menu-tutorial"]', inMenu: true },
    {
      id: locked ? 'menuQuitClosed' : 'menuQuit',
      target: '[data-tour="menu-quit"]',
      inMenu: true,
    },
    { id: 'settings', target: '[data-tour="settings"]' },
    canInstall && { id: 'install', target: '[data-tour="install"]' },
  ];
  return steps.filter((step) => step !== false);
}

export function getExportTutorialSteps({
  hasPhoto,
}: {
  hasPhoto: boolean;
}): TutorialStep[] {
  const steps: (TutorialStep | false)[] = [
    { id: 'exportSelect', target: FIRST_POST },
    hasPhoto && {
      id: 'exportCover',
      target: `${FIRST_POST} [data-tour="cover"]`,
    },
    { id: 'exportCreate', target: '[data-tour="create-album"]' },
  ];
  return steps.filter((step) => step !== false);
}
