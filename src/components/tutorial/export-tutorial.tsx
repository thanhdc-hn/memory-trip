import { useState } from 'react';

import { getExportTutorialSteps } from './tutorial-steps';
import { TutorialTour } from './tutorial-tour';

interface ExportTutorialProps {
  hasPhoto: boolean;
  onClose: () => void;
}

export function ExportTutorial({ hasPhoto, onClose }: ExportTutorialProps) {
  // Kept as they were at the start, so the step count never changes midway.
  const [steps] = useState(() => getExportTutorialSteps({ hasPhoto }));
  return <TutorialTour steps={steps} onClose={onClose} />;
}
