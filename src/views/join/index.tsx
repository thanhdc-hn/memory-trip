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
import { generateRandomNickname } from '@/features/join/utils/randomNickname';
import { usePublicTeam } from '@/hooks/use-public-team';
import { useHoldAppUpdate } from '@/lib/app-update';

export default function JoinPage() {
  const { inviteCode } = useParams<{ inviteCode: string }>();
  const { t, i18n } = useTranslation('join');
  const { team, loading, failed, joinTeam } = usePublicTeam(inviteCode);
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
  const [welcomeIndex] = useState(() =>
    Math.floor(Math.random() * welcomeMessages.length),
  );
  const welcomeMessage = welcomeMessages[welcomeIndex];

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!team) return;

    // Validate nickname
    if (!nickname.trim()) return;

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
    } else if (status === 'throttled') {
      setJoinError(t('errors.throttled'));
    } else if (status === 'closed') {
      setJoinError(t('archived.description'));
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

  if (team.is_locked) {
    return (
      <JoinLayout>
        <ArchivedTeamState name={team.name} />
      </JoinLayout>
    );
  }

  return (
    <JoinLayout>
      <form onSubmit={handleJoin}>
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

          <div className="w-full space-y-6">
            <NicknameInput
              value={nickname}
              onChange={setNickname}
              onRandomize={() =>
                setNickname(generateRandomNickname(i18n.language))
              }
              disabled={isJoining}
            />

            {team.has_password && (
              <PasswordInput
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
            disabled={!nickname.trim() || (team.has_password && !password)}
          />
        </JoinCard>
      </form>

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
