import { Lock } from 'lucide-react';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';

import { JoinCard } from './JoinCard';

interface WaitingTeamStateProps {
  name: string;
  onRetry: () => Promise<void>;
}

/** The password was reset and the leader has not chosen a new one yet. */
export function WaitingTeamState({ name, onRetry }: WaitingTeamStateProps) {
  const { t } = useTranslation('join');
  const [checking, setChecking] = useState(false);

  const handleRetry = async () => {
    setChecking(true);
    await onRetry();
    setChecking(false);
  };

  return (
    <JoinCard rotation={0}>
      <div className="text-6xl">🔑</div>
      <div className="space-y-2">
        <div className="text-paper-text text-2xl font-bold">{name}</div>
        <div className="text-coral flex items-center justify-center gap-2 font-bold">
          <Lock className="h-4 w-4" />
          <span>{t('waiting.label')}</span>
        </div>
        <p className="font-handwritten text-paper-text-muted mt-4">
          {t('waiting.description')}
        </p>
      </div>
      <Button disabled={checking} onClick={() => void handleRetry()}>
        {t('waiting.retry')}
      </Button>
    </JoinCard>
  );
}
