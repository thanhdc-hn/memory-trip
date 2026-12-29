import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { dismissTooltip, useTooltipState } from '@/hooks/use-tooltip-state';
import { STORAGE_KEY } from '@/utils/constants';
import { getInstallPlatform } from '@/utils/install';

import { getTutorialSteps } from './tutorial-steps';
import { TutorialTour } from './tutorial-tour';

interface TimelineTutorialProps {
  /** Whether the page can show the invite now. */
  ready: boolean;
  running: boolean;
  onRunningChange: (running: boolean) => void;
  onMenuOpenChange: (open: boolean) => void;
  locked: boolean;
  readOnly: boolean;
  canPost: boolean;
  isLeader: boolean;
}

/** Offers the tour once per device, then only runs it from the header menu. */
export function TimelineTutorial({
  ready,
  running,
  onRunningChange,
  ...trip
}: TimelineTutorialProps) {
  const { t } = useTranslation('tutorial');
  const { showTooltip: notAsked, dismiss: markAsked } = useTooltipState(
    STORAGE_KEY.TUTORIAL_SEEN,
  );

  const handleClose = (reachedEnd: boolean) => {
    markAsked();
    if (reachedEnd) {
      // The tour covers what these hints say.
      dismissTooltip(STORAGE_KEY.HEART_TOOLTIP);
      dismissTooltip(STORAGE_KEY.SETTINGS_HINT_SEEN);
    }
    onRunningChange(false);
  };

  return (
    <>
      <Modal
        open={ready && notAsked && !running}
        onOpenChange={markAsked}
        title={t('invite.title')}
        description={t('invite.description')}
        contentClassName="w-[calc(100vw-2rem)] max-w-sm rounded-3xl"
      >
        <div className="flex gap-3 pt-4">
          <Button variant="outline" className="flex-1" onClick={markAsked}>
            {t('invite.later')}
          </Button>
          <Button
            variant="accent"
            className="flex-1"
            onClick={() => {
              markAsked();
              onRunningChange(true);
            }}
          >
            {t('invite.start')}
          </Button>
        </div>
      </Modal>
      {running && <RunningTour {...trip} onClose={handleClose} />}
    </>
  );
}

function RunningTour({
  locked,
  readOnly,
  canPost,
  isLeader,
  onMenuOpenChange,
  onClose,
}: Pick<
  TimelineTutorialProps,
  'locked' | 'readOnly' | 'canPost' | 'isLeader' | 'onMenuOpenChange'
> & {
  onClose: (reachedEnd: boolean) => void;
}) {
  // Kept as they were at the start, so the step count never changes midway.
  const [steps] = useState(() =>
    getTutorialSteps({
      locked,
      readOnly,
      canPost,
      isLeader,
      canInstall: getInstallPlatform() !== null,
    }),
  );
  return (
    <TutorialTour
      steps={steps}
      onClose={onClose}
      onMenuOpenChange={onMenuOpenChange}
    />
  );
}
