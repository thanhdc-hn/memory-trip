import enCommon from './locales/en/common.json';
import enContact from './locales/en/contact.json';
import enDemo from './locales/en/demo.json';
import enExport from './locales/en/export.json';
import enHome from './locales/en/home.json';
import enInstall from './locales/en/install.json';
import enJoin from './locales/en/join.json';
import enMisc from './locales/en/misc.json';
import enPosts from './locales/en/posts.json';
import enPrivacy from './locales/en/privacy.json';
import enShare from './locales/en/share.json';
import enTeam from './locales/en/team.json';
import enTimeline from './locales/en/timeline.json';
import enTutorial from './locales/en/tutorial.json';
import jaCommon from './locales/ja/common.json';
import jaContact from './locales/ja/contact.json';
import jaDemo from './locales/ja/demo.json';
import jaExport from './locales/ja/export.json';
import jaHome from './locales/ja/home.json';
import jaInstall from './locales/ja/install.json';
import jaJoin from './locales/ja/join.json';
import jaMisc from './locales/ja/misc.json';
import jaPosts from './locales/ja/posts.json';
import jaPrivacy from './locales/ja/privacy.json';
import jaShare from './locales/ja/share.json';
import jaTeam from './locales/ja/team.json';
import jaTimeline from './locales/ja/timeline.json';
import jaTutorial from './locales/ja/tutorial.json';
import viCommon from './locales/vi/common.json';
import viContact from './locales/vi/contact.json';
import viDemo from './locales/vi/demo.json';
import viExport from './locales/vi/export.json';
import viHome from './locales/vi/home.json';
import viInstall from './locales/vi/install.json';
import viJoin from './locales/vi/join.json';
import viMisc from './locales/vi/misc.json';
import viPosts from './locales/vi/posts.json';
import viPrivacy from './locales/vi/privacy.json';
import viShare from './locales/vi/share.json';
import viTeam from './locales/vi/team.json';
import viTimeline from './locales/vi/timeline.json';
import viTutorial from './locales/vi/tutorial.json';

export const defaultNS = 'common';

export const resources = {
  en: {
    common: enCommon,
    home: enHome,
    join: enJoin,
    team: enTeam,
    timeline: enTimeline,
    posts: enPosts,
    share: enShare,
    export: enExport,
    misc: enMisc,
    privacy: enPrivacy,
    contact: enContact,
    demo: enDemo,
    install: enInstall,
    tutorial: enTutorial,
  },
  vi: {
    common: viCommon,
    home: viHome,
    join: viJoin,
    team: viTeam,
    timeline: viTimeline,
    posts: viPosts,
    share: viShare,
    export: viExport,
    misc: viMisc,
    privacy: viPrivacy,
    contact: viContact,
    demo: viDemo,
    install: viInstall,
    tutorial: viTutorial,
  },
  ja: {
    common: jaCommon,
    home: jaHome,
    join: jaJoin,
    team: jaTeam,
    timeline: jaTimeline,
    posts: jaPosts,
    share: jaShare,
    export: jaExport,
    misc: jaMisc,
    privacy: jaPrivacy,
    contact: jaContact,
    demo: jaDemo,
    install: jaInstall,
    tutorial: jaTutorial,
  },
} as const;
