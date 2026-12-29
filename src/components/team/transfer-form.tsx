import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import { useTeamMembers, useTransferLeadership } from '@/hooks/use-team-leader';

import { MemberPicker } from './member-picker';

export function TransferForm({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation('team');
  const { data: members, isError } = useTeamMembers(true);
  const [pickedId, setPickedId] = useState<string>();
  const transfer = useTransferLeadership(onDone);
  const picked = members?.find(({ id }) => id === pickedId) ?? members?.[0];

  if (!members || !picked)
    return (
      <p className="text-text/60 py-6 text-center text-sm">
        {members
          ? t('members.empty')
          : t(isError ? 'members.failed' : 'common:loading')}
      </p>
    );

  return (
    <div className="space-y-4 pt-4">
      <MemberPicker
        label={t('transfer.title')}
        members={members}
        selectedId={picked.id}
        onSelect={setPickedId}
        disabled={transfer.isPending}
      />
      {transfer.isError && (
        <p role="alert" className="text-coral text-sm">
          {t(
            transfer.error.message.includes('member_left')
              ? 'transfer.memberLeft'
              : 'transfer.failed',
          )}
        </p>
      )}
      <Button
        className="w-full"
        disabled={transfer.isPending}
        onClick={() => transfer.mutate(picked)}
      >
        {t('transfer.confirm')}
      </Button>
    </div>
  );
}
