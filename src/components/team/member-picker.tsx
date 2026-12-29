import dayjs from 'dayjs';

import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils';
import type { TeamMember } from '@/services/public-team.service';
import { getDateFormat } from '@/utils/time';

interface MemberPickerProps {
  /** Best successor first. */
  members: TeamMember[];
  selectedId?: string;
  onSelect: (id: string) => void;
  disabled?: boolean;
  label: string;
}

/** The dates tell apart people who joined twice under the same name. */
export function MemberPicker({
  members,
  selectedId,
  onSelect,
  disabled,
  label,
}: MemberPickerProps) {
  const { t, i18n } = useTranslation('team');
  const format = (date: string) =>
    dayjs(date).format(getDateFormat(i18n.language));

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="max-h-[clamp(7rem,100svh-25rem,40svh)] space-y-2 overflow-y-auto p-1"
    >
      {members.map((member, index) => (
        <label
          key={member.id}
          className={cn(
            'border-border flex cursor-pointer items-center gap-3 rounded-2xl border-2 px-4 py-2.5 text-left transition-colors',
            member.id === selectedId && 'border-primary bg-primary/10',
          )}
        >
          <input
            type="radio"
            name="team-member"
            className="accent-primary h-4 w-4 shrink-0"
            checked={member.id === selectedId}
            disabled={disabled}
            onChange={() => onSelect(member.id)}
          />
          <span className="min-w-0 flex-1">
            <span className="text-text-h flex items-center gap-2 text-sm font-bold">
              <span className="truncate">{member.nickname}</span>
              {index === 0 && members.length > 1 && (
                <span className="bg-primary/20 shrink-0 rounded-full px-2 py-0.5 text-[10px]">
                  {t('members.suggested')}
                </span>
              )}
            </span>
            <span className="text-text/60 block text-xs">
              {t('members.joined', { date: format(member.joined_at) })}
              {' · '}
              {t('members.lastSeen', { date: format(member.last_seen_at) })}
            </span>
          </span>
        </label>
      ))}
    </div>
  );
}
