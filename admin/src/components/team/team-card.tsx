import dayjs from 'dayjs';
import {
  Calendar,
  Copy,
  Image as ImageIcon,
  Lock,
  MessageSquare,
  QrCode,
  Unlock,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { toast } from '@/hooks/use-toast';
import { getInviteUrl } from '@/utils/invite-url';

import { ActionIcon } from '@admin/components/ui/admin-ui';
import { usePendingAction } from '@admin/hooks/use-pending-action';
import type { Team } from '@admin/services/team.service';
import { PUBLIC_SITE_URL } from '@admin/utils/constants';
import { getTeamStatus } from '@admin/utils/team-status';

export type { Team };

export function TeamCard({
  team,
  onToggleLock,
  onQRGenerate,
  onClick,
}: {
  team: Team;
  onToggleLock: (id: string) => Promise<unknown>;
  onClick: (id: string) => void;
  onQRGenerate: (id: string) => void;
}) {
  const { isPending, run } = usePendingAction();
  const status = getTeamStatus(team);

  const copyInviteLink = () => {
    const link = getInviteUrl(team.invite_code, PUBLIC_SITE_URL);
    navigator.clipboard.writeText(link);
    toast({
      title: 'Link Copied!',
      description: 'Invite link copied to clipboard.',
    });
  };

  return (
    <Card
      className="group hover:border-primary/50 cursor-pointer overflow-hidden transition-all active:scale-[0.98]"
      onClick={() => onClick(team.id)}
    >
      <CardContent className="p-5">
        <div className="mb-4 items-start justify-between">
          <div className="space-y-1">
            <div className="group-hover:text-primary flex text-lg font-bold text-gray-900 transition-colors">
              <div className="flex-1">{team.name}</div>
              <Badge
                variant={status === 'Active' ? 'secondary' : 'destructive'}
                className="gap-1"
              >
                {status === 'Active' ? (
                  <Unlock className="h-3 w-3" />
                ) : (
                  <Lock className="h-3 w-3" />
                )}
                {status}
              </Badge>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5 text-xs font-medium text-gray-400">
                <Calendar className="h-3 w-3" />
                {dayjs(team.created_at).format('MM/DD/YYYY')}
              </div>
              {team.has_password && (
                <div className="flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-600">
                  <Lock className="h-2.5 w-2.5" />
                  Protected
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="mb-5 grid grid-cols-2 gap-3">
          <div className="flex flex-col items-center justify-center gap-1 rounded-xl bg-gray-50 p-3">
            <MessageSquare className="h-4 w-4 text-gray-400" />
            <span className="text-sm font-bold text-gray-700">
              {team.post_count || 0}
            </span>
            <span className="text-[10px] font-bold tracking-wider text-gray-400 uppercase">
              Posts
            </span>
          </div>
          <div className="flex flex-col items-center justify-center gap-1 rounded-xl bg-gray-50 p-3">
            <ImageIcon className="h-4 w-4 text-gray-400" />
            <span className="text-sm font-bold text-gray-700">
              {team.image_count || 0}
            </span>
            <span className="text-[10px] font-bold tracking-wider text-gray-400 uppercase">
              Images
            </span>
          </div>
        </div>

        {/* A click on a disabled button lands here: keep it from opening the team. */}
        <div
          className="flex items-center gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            variant="outline"
            size="sm"
            className="h-9 flex-1 gap-1.5 rounded-xl text-xs font-bold"
            onClick={copyInviteLink}
          >
            <Copy className="h-3.5 w-3.5" />
            Copy Link
          </Button>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              className="hover:text-primary h-9 w-9 rounded-xl text-gray-400"
              onClick={() => onQRGenerate(team.id)}
              title={'Generate QR Invite'}
            >
              <QrCode className="h-4 w-4" />
            </Button>
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              className="hover:text-primary h-9 w-9 rounded-xl text-gray-400"
              onClick={() => run(() => onToggleLock(team.id))}
              disabled={isPending}
              aria-busy={isPending}
              title={team.is_locked ? 'Unlock' : 'Lock'}
            >
              <ActionIcon
                icon={team.is_locked ? Unlock : Lock}
                isPending={isPending}
              />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
