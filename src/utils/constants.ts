export const POST_WAIT_TIME = 15 * 1000;

export const MAX_PHOTOS_PER_SHARE = 10;

export const EXPORT_MAX_SELECTION = 40;
export const EXPORT_WARN_SELECTION = 30;

export const DATE_FORMAT = {
  VI: 'DD MMM, YYYY',
  DEFAULT: 'MMM DD, YYYY',
};

export const STORAGE_KEY = {
  TEAM_ID: 'team_id',
  NICKNAME: 'nickname',
  USER_ID: 'memory_user_id',
  DEVICE_TOKEN: 'device_token',
  TIMELINE_SORT: 'timeline_sort',
  HEART_TOOLTIP: 'heart-tooltip-dismissed',
  NICKNAME_TOOLTIP: 'nickname-tooltip-dismissed',
  LANGUAGE: 'language',
  // NOTE: the pre-mount no-flash script in index.html reads this same literal
  // ('theme'). Keep them in sync if this value ever changes.
  THEME: 'theme',
  // Ambient effect selection ('auto' | 'off' | an effect id).
  EFFECT: 'effect',
  // Whether the first-run "settings live here" hint has been dismissed.
  SETTINGS_HINT_SEEN: 'settings_hint_seen',
  // Whether this device was already offered the timeline tutorial.
  TUTORIAL_SEEN: 'tutorial_seen',
  // Whether this device already saw the PDF export tutorial.
  EXPORT_TUTORIAL_SEEN: 'export_tutorial_seen',
};

// Also used by the service worker (see vite.config.ts).
export const IMAGE_CACHE_NAME = 'memory-images';

export const CONTACT_EMAIL = 'thanh.duong1@ntq-solution.com.vn';
// Phone number of the Zalo account. Empty hides Zalo from the contact page.
export const CONTACT_ZALO: string = '0358 500 889';

export const URL_PATH = {
  HOME: '/',
  TIMELINE: '/timeline',
  JOIN: '/join',
  EXPORT: '/export',
  PRIVACY: '/privacy',
  CONTACT: '/contact',
  DEMO: '/demo',
};
