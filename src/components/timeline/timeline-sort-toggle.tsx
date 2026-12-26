import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils';
import type { TimelineSort } from '@/services/posts.service';

const OPTIONS: TimelineSort[] = ['created_at', 'taken_at'];

export function TimelineSortToggle({
  value,
  onChange,
}: {
  value: TimelineSort;
  onChange: (sort: TimelineSort) => void;
}) {
  const { t } = useTranslation('timeline');
  return (
    <div
      role="group"
      data-tour="sort"
      aria-label={t('sort.label')}
      className="bg-sand/20 mx-auto mb-6 flex w-fit rounded-full p-1"
    >
      {OPTIONS.map((option) => (
        <button
          key={option}
          aria-pressed={value === option}
          onClick={() => onChange(option)}
          className={cn(
            'font-rounded rounded-full px-4 py-1.5 text-sm font-medium transition-colors',
            value === option ? 'bg-card text-text-h shadow-sm' : 'text-text/60',
          )}
        >
          {t(`sort.${option}`)}
        </button>
      ))}
    </div>
  );
}
