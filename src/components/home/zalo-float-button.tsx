import { useTranslation } from 'react-i18next';

import { CONTACT_ZALO } from '@/utils/constants';
import { zaloUrl } from '@/utils/zalo-url';

/**
 * Render last on the page: sticky keeps it on screen but stops it at the footer.
 * The negative margin places it in the empty space below the content.
 */
export function ZaloFloatButton() {
  const { t } = useTranslation('contact');
  if (!CONTACT_ZALO) return null;

  return (
    <a
      href={zaloUrl(CONTACT_ZALO)}
      target="_blank"
      rel="noreferrer"
      aria-label={t('zalo.action')}
      className="font-rounded sticky bottom-4 z-40 -mt-17 mb-3 ml-3 flex h-14 w-14 items-center justify-center rounded-full border-2 border-white bg-[#0062e0] text-base font-bold text-white shadow-lg transition-transform hover:scale-105 active:scale-95"
    >
      Zalo
    </a>
  );
}
