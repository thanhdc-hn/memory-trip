import { QueryClientProvider } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';

import { type FC, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { TripStatsStrip } from '@/components/timeline/TripStatsStrip';
import { TimelineDays } from '@/components/timeline/timeline-days';
import { Button } from '@/components/ui/button';
import {
  type DemoTexts,
  createDemoTrip,
  demoStats,
} from '@/features/demo/demo-trip';
import { URL_PATH } from '@/utils/constants';

const Demo: FC = () => {
  const { t, i18n } = useTranslation(['demo', 'common']);
  const { language } = i18n;
  const { client, posts } = useMemo(
    () =>
      createDemoTrip(
        i18n.getFixedT(language, 'demo')('posts', {
          returnObjects: true,
        }) as unknown as Record<string, DemoTexts>,
      ),
    [i18n, language],
  );

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div
      lang={language}
      className="bg-surface flex min-h-screen flex-col items-center"
    >
      <header className="bg-surface/90 border-border/50 safe-top sticky top-0 z-40 w-full border-b-2 px-4 pt-2 pb-2 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-2">
          <Link
            to={URL_PATH.HOME}
            aria-label={t('common:back')}
            className="text-text hover:text-primary flex h-11 w-11 shrink-0 items-center justify-center"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </Link>
          <span className="bg-primary/10 text-text font-rounded rounded-full px-3 py-1 text-sm font-medium whitespace-nowrap">
            {t('badge')}
          </span>
          <Button asChild size="sm" className="shrink-0">
            <Link to={URL_PATH.CONTACT}>{t('ctaShort')}</Link>
          </Button>
        </div>
      </header>

      <div className="w-full max-w-2xl flex-1 px-4 py-8">
        <div className="mb-8 text-center">
          <div
            role="heading"
            aria-level={1}
            className="text-text-h text-3xl font-bold"
          >
            {t('tripName')}
          </div>
          <TripStatsStrip stats={demoStats} />
          <p className="bg-primary/10 text-text font-rounded mt-6 rounded-2xl p-4 text-sm leading-relaxed">
            {t('notice')}
          </p>
        </div>

        <QueryClientProvider client={client}>
          <TimelineDays posts={posts} sort="created_at" readOnly />
        </QueryClientProvider>

        <div className="bg-card border-border mt-12 space-y-4 rounded-3xl border-2 p-6 text-center">
          <div
            role="heading"
            aria-level={2}
            className="text-text-h text-2xl font-bold"
          >
            {t('endTitle')}
          </div>
          <p className="text-text font-rounded leading-relaxed">
            {t('endBody')}
          </p>
          <Button
            asChild
            size="lg"
            className="h-auto min-h-14 max-w-full px-6 py-3 whitespace-normal"
          >
            <Link to={URL_PATH.CONTACT}>{t('cta')}</Link>
          </Button>
        </div>
      </div>
    </div>
  );
};

export default Demo;
