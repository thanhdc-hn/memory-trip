import { type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { InfoHeading, InfoPage } from '@/components/layout/info-page';
import { URL_PATH } from '@/utils/constants';

// Change this together with the text in locales/*/privacy.json.
const UPDATED_AT = '2026-12-26';

interface Section {
  title: string;
  items: string[];
}

const Privacy: FC = () => {
  const { t, i18n } = useTranslation(['privacy', 'contact']);
  const sections = t('sections', { returnObjects: true }) as Section[];

  return (
    <InfoPage title={t('title')}>
      <div className="space-y-3">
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
          <InfoHeading>{title}</InfoHeading>
          <ul className="list-disc space-y-2 pl-5 leading-relaxed">
            {items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ))}

      <section className="space-y-3">
        <InfoHeading>{t('contact.title')}</InfoHeading>
        <p className="leading-relaxed">{t('contact.body')}</p>
        <Link
          to={URL_PATH.CONTACT}
          className="inline-flex min-h-11 items-center font-medium underline underline-offset-4"
        >
          {t('contact:title')}
        </Link>
      </section>
    </InfoPage>
  );
};

export default Privacy;
