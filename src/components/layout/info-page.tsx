import { ArrowLeft } from 'lucide-react';

import { type ReactNode, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { URL_PATH } from '@/utils/constants';

/** Shell for text pages that are linked from the footer. */
export function InfoPage({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const { t, i18n } = useTranslation('common');

  // The link sits in the footer, so the previous page was scrolled down.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="bg-surface text-text font-rounded min-h-screen px-4 py-8 md:py-12">
      <article lang={i18n.language} className="mx-auto max-w-2xl space-y-8">
        <Link
          to={URL_PATH.HOME}
          className="hover:text-primary inline-flex min-h-11 items-center gap-2 font-medium underline-offset-4 hover:underline"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          {t('back')}
        </Link>
        <div
          role="heading"
          aria-level={1}
          className="text-text-h text-4xl font-bold"
        >
          {title}
        </div>
        {children}
      </article>
    </div>
  );
}

export function InfoHeading({ children }: { children: ReactNode }) {
  return (
    <div
      role="heading"
      aria-level={2}
      className="text-text-h text-xl font-bold"
    >
      {children}
    </div>
  );
}
