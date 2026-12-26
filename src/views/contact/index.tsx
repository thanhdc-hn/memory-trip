import { Check, Copy, Mail, MessageCircle } from 'lucide-react';

import { type ComponentType, type FC, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { InfoHeading, InfoPage } from '@/components/layout/info-page';
import { Button } from '@/components/ui/button';
import { CONTACT_EMAIL, CONTACT_ZALO } from '@/utils/constants';
import { zaloUrl } from '@/utils/zalo-url';

interface ChannelProps {
  icon: ComponentType<{ className?: string }>;
  name: string;
  hint: string;
  value: string;
  href: string;
  action: string;
}

function Channel({
  icon: Icon,
  name,
  hint,
  value,
  href,
  action,
}: ChannelProps) {
  const { t } = useTranslation(['contact', 'common']);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked: the value is on screen and can be selected.
    }
  };

  return (
    <section className="bg-card border-border space-y-4 rounded-3xl border-2 p-5">
      <div className="flex items-center gap-3">
        <Icon className="text-accent h-7 w-7 shrink-0" aria-hidden="true" />
        <InfoHeading>{name}</InfoHeading>
      </div>
      <p className="leading-relaxed">{hint}</p>
      <p className="text-text-h text-lg font-medium break-all select-all">
        {value}
      </p>
      <div className="flex flex-wrap gap-3">
        <Button asChild>
          <a
            href={href}
            {...(href.startsWith('https:') && {
              target: '_blank',
              rel: 'noreferrer',
            })}
          >
            {action}
          </a>
        </Button>
        <Button
          variant="outline"
          onClick={copy}
          aria-label={t('copyValue', { value })}
        >
          {copied ? (
            <Check className="mr-2 h-4 w-4" aria-hidden="true" />
          ) : (
            <Copy className="mr-2 h-4 w-4" aria-hidden="true" />
          )}
          <span aria-live="polite">
            {t(copied ? 'common:copied' : 'common:copy')}
          </span>
        </Button>
      </div>
    </section>
  );
}

const Contact: FC = () => {
  const { t } = useTranslation('contact');
  const topics = t('topics', { returnObjects: true }) as string[];

  return (
    <InfoPage title={t('title')}>
      <p className="text-lg">{t('intro')}</p>

      {CONTACT_ZALO && (
        <Channel
          icon={MessageCircle}
          name="Zalo"
          hint={t('zalo.hint')}
          value={CONTACT_ZALO}
          href={zaloUrl(CONTACT_ZALO)}
          action={t('zalo.action')}
        />
      )}
      <Channel
        icon={Mail}
        name="Email"
        hint={t('email.hint')}
        value={CONTACT_EMAIL}
        href={`mailto:${CONTACT_EMAIL}`}
        action={t('email.action')}
      />

      <section className="space-y-3">
        <InfoHeading>{t('topicsTitle')}</InfoHeading>
        <ul className="list-disc space-y-2 pl-5 leading-relaxed">
          {topics.map((topic) => (
            <li key={topic}>{topic}</li>
          ))}
        </ul>
      </section>
    </InfoPage>
  );
};

export default Contact;
