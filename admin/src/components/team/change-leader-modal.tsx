import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { Loader2 } from 'lucide-react';

import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { cn } from '@/lib/utils';

import { usePendingAction } from '@admin/hooks/use-pending-action';
import { type Team, teamService } from '@admin/services/team.service';

interface ChangeLeaderModalProps {
  team: Team;
  onClose: () => void;
  onConfirm: (memberId: string) => Promise<unknown>;
}

/** Render it only while open. */
export function ChangeLeaderModal({
  team,
  onClose,
  onConfirm,
}: ChangeLeaderModalProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { isPending, run } = usePendingAction();
  const { data: members, isError } = useQuery({
    queryKey: ['team-members', team.id],
    queryFn: () => teamService.getMembers(team.id),
    gcTime: 0,
  });

  const handleConfirm = async () => {
    if (selectedId && (await run(() => onConfirm(selectedId)))) onClose();
  };

  return (
    <Modal
      open
      onOpenChange={() => !isPending && onClose()}
      title="Change Leader"
      description={`The new leader of ${team.name} can change the password and delete any post. The current leader becomes a member.`}
      contentClassName="sm:max-w-[400px] rounded-3xl"
    >
      <div className="space-y-4 py-4">
        {!members ? (
          <p className="py-6 text-center text-sm text-gray-500">
            {isError ? 'Failed to load the members.' : 'Loading...'}
          </p>
        ) : members.length === 0 ? (
          <p className="py-6 text-center text-sm text-gray-500">
            Nobody has joined yet.
          </p>
        ) : (
          <div
            role="radiogroup"
            aria-label="Members"
            className="max-h-[45vh] space-y-2 overflow-y-auto p-1"
          >
            {members.map((member) => (
              <label
                key={member.id}
                className={cn(
                  'border-border flex items-center gap-3 rounded-xl border-2 px-4 py-2.5',
                  member.is_leader ? 'opacity-60' : 'cursor-pointer',
                  member.id === selectedId && 'border-primary bg-primary/5',
                )}
              >
                <input
                  type="radio"
                  name="leader"
                  className="accent-primary h-4 w-4 shrink-0"
                  checked={member.id === selectedId}
                  disabled={member.is_leader || isPending}
                  onChange={() => setSelectedId(member.id)}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-gray-900">
                    {member.nickname}
                    {member.is_leader && ' 👑'}
                  </span>
                  <span className="block text-xs text-gray-500">
                    Joined {dayjs(member.joined_at).format('MM/DD/YYYY')} · Last
                    seen {dayjs(member.last_seen_at).format('MM/DD/YYYY HH:mm')}
                  </span>
                </span>
              </label>
            ))}
          </div>
        )}
        <div className="flex gap-3">
          <Button
            variant="outline"
            className="flex-1 rounded-xl px-3"
            onClick={onClose}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button
            className="flex-1 rounded-xl px-3"
            disabled={!selectedId || isPending}
            aria-busy={isPending}
            aria-label="Make leader"
            onClick={() => void handleConfirm()}
          >
            {isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              'Make Leader'
            )}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
