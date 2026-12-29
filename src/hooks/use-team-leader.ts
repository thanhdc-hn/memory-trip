import {
  type QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useToast } from '@/hooks/use-toast';
import { offlineQuery } from '@/lib/query-client';
import {
  type PublicTeam,
  type TeamMember,
  publicTeamService,
} from '@/services/public-team.service';
import {
  hasSeenLeaderNotice,
  markLeaderNoticeSeen,
  resetLeaderNotice,
} from '@/utils/leader-notice';
import { queryKeys } from '@/utils/query-keys';

const refreshTeam = (client: QueryClient) =>
  client.invalidateQueries({ queryKey: queryKeys.currentTeam });

/** Reads what `useCurrentTeam` has loaded, without loading it again. */
export function useIsLeader(): boolean {
  const { data } = useQuery({
    ...offlineQuery,
    queryKey: queryKeys.currentTeam,
    queryFn: publicTeamService.getCurrentTeam,
    enabled: false,
    select: (team) => team?.is_leader ?? false,
  });
  return data ?? false;
}

export function useTeamMembers(enabled: boolean) {
  const client = useQueryClient();
  return useQuery({
    queryKey: queryKeys.teamMembers,
    queryFn: async () => {
      try {
        return await publicTeamService.getMembers();
      } catch (error) {
        // The role may have moved to someone else in the meantime.
        void refreshTeam(client);
        throw error;
      }
    },
    enabled,
    networkMode: 'always',
    staleTime: 0,
    gcTime: 0,
  });
}

export function useSetPassword(onDone: () => void) {
  const client = useQueryClient();
  const { toast } = useToast();
  const { t } = useTranslation('team');

  return useMutation({
    networkMode: 'always',
    mutationFn: publicTeamService.setPassword,
    onSuccess: (_, password) => {
      const hasPassword = !!password.trim();
      client.setQueryData<PublicTeam | null>(
        queryKeys.currentTeam,
        (team) =>
          team && {
            ...team,
            has_password: hasPassword,
            password_pending: false,
          },
      );
      toast({ title: t(hasPassword ? 'password.saved' : 'password.removed') });
      onDone();
    },
    onError: () => refreshTeam(client),
  });
}

export function useTransferLeadership(onDone: () => void) {
  const client = useQueryClient();
  const { toast } = useToast();
  const { t } = useTranslation('team');

  return useMutation({
    networkMode: 'always',
    mutationFn: ({ id }: TeamMember) =>
      publicTeamService.transferLeadership(id),
    onSuccess: (_, { nickname }) => {
      client.setQueryData<PublicTeam | null>(
        queryKeys.currentTeam,
        (team) => team && { ...team, is_leader: false, leader_name: nickname },
      );
      toast({ title: t('transfer.done', { name: nickname }) });
      onDone();
    },
    onError: () => {
      void client.invalidateQueries({ queryKey: queryKeys.teamMembers });
      return refreshTeam(client);
    },
  });
}

/** Whether to tell this person, once, that they have become the leader. */
export function useLeaderNotice(team: PublicTeam | null) {
  const teamId = team?.id;
  const isLeader = team?.is_leader;
  const [dismissedFor, setDismissedFor] = useState<string | null>(null);

  useEffect(() => {
    if (!teamId || isLeader !== false) return;
    resetLeaderNotice(teamId);
    setDismissedFor(null);
  }, [teamId, isLeader]);

  const dismiss = useCallback(() => {
    if (!teamId) return;
    markLeaderNoticeSeen(teamId);
    setDismissedFor(teamId);
  }, [teamId]);

  return {
    open:
      !!teamId &&
      !!isLeader &&
      dismissedFor !== teamId &&
      !hasSeenLeaderNotice(teamId),
    dismiss,
  };
}
