import { LogOut } from 'lucide-react';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { MemberPicker } from '@/components/team/member-picker';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { useOutboxStore } from '@/features/outbox/outbox-store';
import { useIsLeader, useTeamMembers } from '@/hooks/use-team-leader';
import { leaveTeam } from '@/utils/trip-session';

interface QuitTeamDialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function QuitTeamDialog({
  open,
  onOpenChange,
}: QuitTeamDialogProps = {}) {
  const { t } = useTranslation('timeline');

  const unsentCount = useOutboxStore((s) => s.items.length);
  const isLeader = useIsLeader();
  const { data: members, isError } = useTeamMembers(isLeader && open !== false);
  const [pickedId, setPickedId] = useState<string>();
  const [leaving, setLeaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const successorId =
    members?.find(({ id }) => id === pickedId)?.id ?? members?.[0]?.id;

  const handleLeave = async () => {
    setLeaving(true);
    setFailed(false);
    try {
      await leaveTeam(isLeader, successorId);
    } catch (err) {
      console.error('Failed to leave the team:', err);
      setFailed(true);
      setLeaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {onOpenChange === undefined && (
        <DialogTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="text-text/60 transition-colors hover:bg-red-50 hover:text-red-500"
          >
            <LogOut className="h-5 w-5" />
            <span className="sr-only">{t('quitTeam')}</span>
          </Button>
        </DialogTrigger>
      )}
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="text-center text-2xl font-bold">
            {t('quitDialog.title')}
          </DialogTitle>
          <DialogDescription className="pt-4 text-center text-base">
            {t('quitDialog.description')}
          </DialogDescription>
        </DialogHeader>
        {isLeader && members?.length ? (
          <div className="space-y-2">
            <p className="text-text text-sm font-medium">
              {t('team:quit.successor')}
            </p>
            <MemberPicker
              label={t('team:quit.successor')}
              members={members}
              selectedId={successorId}
              onSelect={setPickedId}
              disabled={leaving}
            />
          </div>
        ) : (
          <div className="flex justify-center py-6 text-6xl">👋</div>
        )}
        {(failed || (isLeader && isError)) && (
          <p role="alert" className="text-coral text-center text-sm">
            {t('team:quit.failed')}
          </p>
        )}
        {unsentCount > 0 && (
          <p className="text-coral text-center text-sm font-medium">
            {t('quitDialog.unsent', { count: unsentCount })}
          </p>
        )}
        <DialogFooter className="gap-2 sm:justify-center">
          <DialogClose asChild>
            <Button variant="outline" className="flex-1 sm:flex-none">
              {t('quitDialog.stay')}
            </Button>
          </DialogClose>
          <Button
            variant="destructive"
            className="flex-1 sm:flex-none"
            disabled={leaving || (isLeader && !members)}
            onClick={() => void handleLeave()}
          >
            {t('quitDialog.confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
