import {
  AppWindow,
  Compass,
  EllipsisVertical,
  Globe,
  Info,
  type LucideIcon,
  Share,
  Smartphone,
  SquarePlus,
} from 'lucide-react';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils';
import type { MobilePlatform } from '@/utils/install';

const PLATFORMS: { id: MobilePlatform; label: string }[] = [
  { id: 'ios', label: 'iPhone / iPad' },
  { id: 'android', label: 'Android' },
];

// One icon per step, in the order of the `steps` lists in install.json.
const STEP_ICONS: Record<MobilePlatform, LucideIcon[]> = {
  ios: [Compass, Share, SquarePlus, AppWindow],
  android: [Globe, EllipsisVertical, SquarePlus, Smartphone],
};

export function InstallGuide({
  defaultPlatform,
}: {
  defaultPlatform: MobilePlatform;
}) {
  const { t } = useTranslation('install');
  const [platform, setPlatform] = useState(defaultPlatform);
  const steps = t(`${platform}.steps`, { returnObjects: true }) as string[];

  return (
    <div className="flex flex-col gap-4 pt-1">
      <div
        role="group"
        aria-label={t('platform')}
        className="bg-sand/20 mx-auto flex w-fit rounded-full p-1"
      >
        {PLATFORMS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={platform === id}
            onClick={() => setPlatform(id)}
            className={cn(
              'font-rounded rounded-full px-4 py-1.5 text-sm font-medium transition-colors',
              platform === id
                ? 'bg-card text-text-h shadow-sm'
                : 'text-text/60',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <ol className="space-y-3">
        {steps.map((step, index) => {
          const Icon = STEP_ICONS[platform][index];
          return (
            <li key={step} className="flex items-start gap-3">
              <span
                className="bg-sand/30 text-text-h flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                aria-hidden="true"
              >
                <Icon className="h-5 w-5" />
              </span>
              <span className="text-text min-w-0 pt-1.5 text-sm leading-relaxed">
                {index + 1}. {step}
              </span>
            </li>
          );
        })}
      </ol>

      <div className="bg-sand/20 text-text flex items-start gap-2 rounded-2xl p-3 text-xs leading-relaxed">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div className="space-y-1.5">
          <p>{t('inAppBrowser')}</p>
          <p>{t(`${platform}.note`)}</p>
        </div>
      </div>
    </div>
  );
}
