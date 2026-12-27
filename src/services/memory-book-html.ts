import dayjs from 'dayjs';

import i18n from '@/i18n';
import type { PostComment } from '@/services/comments.service';
import type { Post } from '@/services/posts.service';
import type { PublicTeam } from '@/services/public-team.service';
import { getFrameDecoration } from '@/utils/polaroid';
import { getDateFormat } from '@/utils/time';

/**
 * Markup of the memory book: one HTML file that opens offline in any browser.
 * It has no scripts, because the iPhone file preview may not run them.
 */

export interface BookPhoto {
  /** Data URL. */
  src: string;
  width?: number;
  height?: number;
}

export interface BookEntry {
  post: Post;
  hearts: number;
  comments: PostComment[];
  /** `null` when the memory has no photo, or it could not be downloaded. */
  photo: BookPhoto | null;
}

const THEME_TOKENS = [
  '--primary',
  '--accent',
  '--surface',
  '--card',
  '--text',
  '--text-h',
  '--border',
  '--bg-pattern',
  '--frame-paper',
  '--frame-ink',
  '--frame-ink-muted',
  '--frame-edge',
  '--frame-shadow',
  '--frame-tape',
  '--frame-texture',
  '--frame-texture-size',
  '--frame-radius',
  '--theme-emoji',
];

const STYLES = `
* { box-sizing: border-box; }
body { margin: 0; overflow-x: hidden; background: var(--surface); background-image: var(--bg-pattern); background-size: 40px 40px; color: var(--text); font: 17px/1.6 system-ui, sans-serif; overflow-wrap: anywhere; }
main { max-width: 40rem; margin: 0 auto; padding: 0 1rem 4rem; }
.cover { display: flex; min-height: 70vh; flex-direction: column; justify-content: center; gap: .75rem; text-align: center; }
h1, h2, .hand { font-family: 'Patrick Hand', cursive; font-weight: 400; }
h1 { margin: 0; color: var(--text-h); font-size: 3rem; line-height: 1.15; }
h2 { margin: 3rem 0 1.5rem; border-bottom: 2px dashed var(--border); color: var(--text-h); font-size: 1.75rem; }
.cover p { margin: 0; }
.memory { margin-bottom: 3rem; break-inside: avoid; }
.frame { position: relative; padding: .75rem .75rem 1.25rem; border: 1px solid var(--frame-edge); border-radius: var(--frame-radius); background-color: var(--frame-paper); background-image: var(--frame-texture); background-size: var(--frame-texture-size); box-shadow: var(--frame-shadow); color: var(--frame-ink); }
.frame[data-deco='tape']::before { content: ''; position: absolute; top: -9px; left: 50%; width: 3.75rem; height: 1.25rem; background: var(--frame-tape); transform: translateX(-50%) rotate(-3deg); }
.frame[data-deco='sticker']::after { content: var(--theme-emoji, none); position: absolute; top: -12px; right: -4px; font-size: 1.5rem; line-height: 1; transform: rotate(12deg); }
img { display: block; width: 100%; height: auto; border-radius: 2px; }
.frame p { margin: .75rem .5rem 0; text-align: center; white-space: pre-wrap; font-size: 1.25rem; line-height: 1.4; }
.frame .note { margin: 2.5rem 1rem; font-size: 1.5rem; }
.frame .missing { margin: 3rem 1rem; color: var(--frame-ink-muted); font-size: 1rem; }
.meta { display: flex; flex-wrap: wrap; gap: 0 1rem; margin: 1rem .5rem 0; font-size: .9rem; }
.comments { margin: .75rem 0 0; padding: .5rem 1rem; border: 1px solid var(--border); border-radius: 1rem; background: var(--card); list-style: none; font-size: .95rem; }
.comments li { padding: .25rem 0; white-space: pre-wrap; }
footer { margin-top: 4rem; text-align: center; font-size: .9rem; }
@media print { .cover { min-height: 0; padding: 4rem 0; } }
`;

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (char) => ESCAPES[char]);

const t = (key: string, options?: Record<string, unknown>) =>
  escapeHtml(String(i18n.t(`timeline:book.${key}`, options)));

const formatDay = (date: string) =>
  dayjs(date).format(getDateFormat(i18n.language));

function themeStyles(): string {
  const styles = getComputedStyle(document.documentElement);
  return THEME_TOKENS.map((name) => {
    const value = styles.getPropertyValue(name).trim();
    return value && `${name}: ${value};`;
  })
    .filter(Boolean)
    .join(' ');
}

export function renderBookStart(
  team: PublicTeam,
  entries: Omit<BookEntry, 'photo'>[],
  fontUrl: string | null,
): string {
  const days = [
    ...new Set(
      [entries.at(0), entries.at(-1)].flatMap((entry) =>
        entry ? [formatDay(entry.post.taken_at)] : [],
      ),
    ),
  ];
  const people = [
    ...new Set(
      entries.flatMap(({ post, comments }) => [
        post.author_name,
        ...comments.map((comment) => comment.author_name),
      ]),
    ),
  ];
  const font = fontUrl
    ? `@font-face { font-family: 'Patrick Hand'; src: url(${fontUrl}); }`
    : '';

  // The policy keeps the file from ever running code or calling a server.
  return `<!doctype html>
<html lang="${escapeHtml(i18n.language)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'">
<title>${escapeHtml(team.name)}</title>
<style>${font} :root { ${themeStyles()} } ${STYLES}</style>
</head>
<body>
<main>
<header class="cover">
<h1>${escapeHtml(team.name)}</h1>
<p>${escapeHtml(days.join(' – '))}</p>
<p>${t('memories', { count: entries.length })}</p>
<p class="hand">${escapeHtml(people.map((name) => `@${name}`).join('  '))}</p>
</header>
`;
}

export function renderBookDay(date: string): string {
  return `<h2>${escapeHtml(formatDay(date))}</h2>\n`;
}

export function renderBookEntry({
  post,
  hearts,
  comments,
  photo,
}: BookEntry): string {
  const caption = post.caption ? escapeHtml(post.caption) : '';
  const size =
    photo?.width && photo.height
      ? ` width="${photo.width}" height="${photo.height}"`
      : '';
  const content = post.image_path
    ? (photo
        ? `<img src="${photo.src}"${size} alt="${caption}">`
        : `<p class="missing">${t('photoMissing')}</p>`) +
      (caption && `<p class="hand">${caption}</p>`)
    : `<p class="hand note">${caption}</p>`;
  const rotation = ((parseInt(post.id.slice(0, 8), 16) || 0) % 3) - 1;

  const meta = [
    `@${escapeHtml(post.author_name)}`,
    dayjs(post.taken_at).format('HH:mm'),
    post.location && `📍 ${escapeHtml(post.location)}`,
    hearts > 0 && `❤️ ${hearts}`,
  ]
    .filter(Boolean)
    .map((item) => `<span>${item}</span>`)
    .join('');
  const list = comments
    .map(
      ({ author_name, body }) =>
        `<li><b>@${escapeHtml(author_name)}</b> ${escapeHtml(body)}</li>`,
    )
    .join('');

  return `<article class="memory">
<div class="frame" data-deco="${getFrameDecoration(post.id)}" style="transform: rotate(${rotation}deg)">${content}</div>
<div class="meta">${meta}</div>
${list && `<ul class="comments">${list}</ul>`}
</article>
`;
}

export function renderBookEnd(): string {
  return `<footer>${t('savedOn', { date: dayjs().format(getDateFormat(i18n.language)) })}</footer>
</main>
</body>
</html>
`;
}
