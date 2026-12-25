import { LogOut } from 'lucide-react';

import { useTranslation } from 'react-i18next';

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
        <div className="flex justify-center py-6 text-6xl">👋</div>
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
            onClick={() => void leaveTeam()}
          >
            {t('quitDialog.confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
