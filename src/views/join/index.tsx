import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';

import { Float } from '@/components/animation/animation-utils';
import { ArchivedTeamState } from '@/components/join/ArchivedTeamState';
import { InvalidTeamState } from '@/components/join/InvalidTeamState';
import { JoinButton } from '@/components/join/JoinButton';
import { JoinCard } from '@/components/join/JoinCard';
import { JoinLayout } from '@/components/join/JoinLayout';
import { JoinSkeleton } from '@/components/join/JoinSkeleton';
import { NicknameInput } from '@/components/join/NicknameInput';
import { PasswordInput } from '@/components/join/PasswordInput';
import { WaitingTeamState } from '@/components/join/WaitingTeamState';
import { NoPasswordDialog } from '@/components/team/no-password-dialog';
import { generateRandomNickname } from '@/features/join/utils/randomNickname';
import { usePublicTeam } from '@/hooks/use-public-team';
import { useHoldAppUpdate } from '@/lib/app-update';
import {
  PASSWORD_MIN_LENGTH,
  isPasswordTooShort,
} from '@/services/public-team.service';

export default function JoinPage() {
  const { inviteCode } = useParams<{ inviteCode: string }>();
  const { t, i18n } = useTranslation('join');
  const { team, loading, failed, joinTeam, refreshTeam } =
    usePublicTeam(inviteCode);
  useHoldAppUpdate(true);

  const welcomeMessages = t('welcomeMessages', {
    returnObjects: true,
  }) as string[];

  const [nickname, setNickname] = useState(() =>
    generateRandomNickname(i18n.language),
  );
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [isJoining, setIsJoining] = useState(false);
  const [confirmNoPassword, setConfirmNoPassword] = useState(false);
  const [welcomeIndex] = useState(() =>
    Math.floor(Math.random() * welcomeMessages.length),
  );
  const welcomeMessage = welcomeMessages[welcomeIndex];

  const isCreating = team?.join_mode === 'create';
  const needsPassword = team?.join_mode === 'password';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!team || !nickname.trim()) return;

    if (isCreating && isPasswordTooShort(password)) {
      setJoinError(t('team:password.tooShort', { min: PASSWORD_MIN_LENGTH }));
    } else if (isCreating && !password.trim()) {
      setConfirmNoPassword(true);
    } else {
      void join();
    }
  };

  const join = async () => {
    setIsJoining(true);
    setJoinError(null);

    const status = await joinTeam(nickname, password);
    // The page is already navigating to the timeline.
    if (status === 'ok') return;

    setIsJoining(false);
    if (status === 'wrong_password') {
      setPasswordError(true);
      setJoinError(t('errors.wrongPassword'));
      setTimeout(() => setPasswordError(false), 1000);
      // The leader has set a password since the page was opened.
      if (!needsPassword) await refreshTeam();
    } else if (status === 'throttled') {
      setJoinError(t('errors.throttled'));
    } else if (status === 'closed') {
      setJoinError(t('archived.description'));
    } else if (
      status === 'already_set_up' ||
      status === 'setup_required' ||
      status === 'password_pending'
    ) {
      setPassword('');
      if (status === 'already_set_up') setJoinError(t('errors.alreadySetUp'));
      await refreshTeam();
    } else {
      setJoinError(
        t(status === 'error' ? 'errors.network' : 'errors.notFound'),
      );
    }
  };

  if (loading) {
    return (
      <JoinLayout>
        <JoinSkeleton />
      </JoinLayout>
    );
  }

  if (!team) {
    return (
      <JoinLayout>
        {failed ? (
          <p className="text-text font-rounded text-center">
            {t('errors.network')}
          </p>
        ) : (
          <InvalidTeamState />
        )}
      </JoinLayout>
    );
  }

  // A lock only keeps new people out.
  if (team.is_closed || (team.is_locked && team.join_mode !== 'member')) {
    return (
      <JoinLayout>
        <ArchivedTeamState name={team.name} />
      </JoinLayout>
    );
  }

  if (team.join_mode === 'waiting') {
    return (
      <JoinLayout>
        <WaitingTeamState name={team.name} onRetry={refreshTeam} />
      </JoinLayout>
    );
  }

  return (
    <JoinLayout>
      <form onSubmit={handleSubmit}>
        <JoinCard>
          <div className="space-y-1">
            <h1 className="text-primary text-3xl font-bold">{team.name}</h1>
            <p className="font-handwritten text-paper-text-muted text-lg italic">
              {welcomeMessage}
            </p>
          </div>

          <Float delay={0.2}>
            <div className="my-2 text-7xl">📸</div>
          </Float>

          {isCreating && (
            <p className="bg-primary/10 text-paper-text font-rounded rounded-2xl p-3 text-sm">
              {t('firstMember')}
            </p>
          )}

          <div className="w-full space-y-6">
            <NicknameInput
              value={nickname}
              onChange={setNickname}
              onRandomize={() =>
                setNickname(generateRandomNickname(i18n.language))
              }
              disabled={isJoining}
            />

            {(isCreating || needsPassword) && (
              <PasswordInput
                create={isCreating}
                value={password}
                onChange={setPassword}
                error={passwordError}
                disabled={isJoining}
              />
            )}
          </div>

          {joinError && (
            <p
              role="alert"
              className="text-coral font-rounded text-center text-sm"
            >
              {joinError}
            </p>
          )}

          <JoinButton
            loading={isJoining}
            disabled={!nickname.trim() || (needsPassword && !password)}
          />
        </JoinCard>
      </form>

      <NoPasswordDialog
        open={confirmNoPassword}
        onOpenChange={setConfirmNoPassword}
        onConfirm={() => void join()}
      />

      {/* Decorative stickers */}
      <div className="pointer-events-none fixed inset-0 hidden overflow-hidden md:block">
        <div className="absolute top-[20%] left-[10%] -rotate-12 opacity-20">
          <div className="text-6xl">🌴</div>
        </div>
        <div className="absolute right-[15%] bottom-[15%] rotate-12 opacity-20">
          <div className="text-6xl">🍦</div>
        </div>
        <div className="absolute top-[10%] right-[10%] rotate-6 opacity-20">
          <div className="text-6xl">⭐</div>
        </div>
      </div>
    </JoinLayout>
  );
}
