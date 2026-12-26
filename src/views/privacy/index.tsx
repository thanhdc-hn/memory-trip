import { ArrowLeft, Mail } from 'lucide-react';

import { type FC, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { CONTACT_EMAIL, URL_PATH } from '@/utils/constants';

// Change this together with the text in locales/*/privacy.json.
const UPDATED_AT = '2026-12-26';

interface Section {
  title: string;
  items: string[];
}

const Privacy: FC = () => {
  const { t, i18n } = useTranslation('privacy');
  const sections = t('sections', { returnObjects: true }) as Section[];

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

        <div className="space-y-3">
          <div
            role="heading"
            aria-level={1}
            className="text-text-h text-4xl font-bold"
          >
            {t('title')}
          </div>
          <p className="text-sm">
            {t('updated', {
              date: new Intl.DateTimeFormat(i18n.language, {
                dateStyle: 'long',
                timeZone: 'UTC',
              }).format(new Date(UPDATED_AT)),
            })}
          </p>
          <p className="text-lg">{t('intro')}</p>
        </div>

        {sections.map(({ title, items }) => (
          <section key={title} className="space-y-3">
            <div
              role="heading"
              aria-level={2}
              className="text-text-h text-xl font-bold"
            >
              {title}
            </div>
            <ul className="list-disc space-y-2 pl-5 leading-relaxed">
              {items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ))}

        <section className="space-y-3">
          <div
            role="heading"
            aria-level={2}
            className="text-text-h text-xl font-bold"
          >
            {t('contact.title')}
          </div>
          <p className="leading-relaxed">{t('contact.body')}</p>
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="inline-flex min-h-11 items-center gap-2 font-medium break-all underline underline-offset-4"
          >
            <Mail className="h-5 w-5 shrink-0" aria-hidden="true" />
            {CONTACT_EMAIL}
          </a>
        </section>
      </article>
    </div>
  );
};

export default Privacy;
