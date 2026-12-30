# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Security

- Team passwords are stored as bcrypt hashes and can no longer be read by admins. Existing passwords keep working. **Run `20261229_team_leader.sql`, then deploy both sites**
- Team ids are only given out by the `join_team` RPC; `public_team_preview` is no longer readable by clients
- Password attempts are limited for teams and for the admin login
- Hearts, comments and photos are limited to the caller's team; closed trips and post limits are enforced by the database
- Admin sessions are signed on the server; `VITE_SUPABASE_ADMIN_SECRET` is gone. **Rotate `ADMIN_SECRET` and `ADMIN_PASSWORD`**
- Locking a team only stops new posts and new members. Editing, deleting, comments and team management keep working. A trip past its closing date is still read-only
- Comments load 20 at a time, latest first. Memories with more than 1000 comments used to hide the newest ones
- Admin moved from `/admin` to its own site in `admin/`, installable on Android. The public site no longer has the admin functions or needs the service role key (see DEPLOY.md, section 5.5)

### Added

- Team leader: the first person to join sets the team password, or leaves it empty after a warning, and leads the team. The leader can delete any memory, change the password and hand over the role, and picks a successor when leaving
- The leader can delete any comment. Comments are limited to 10 a minute per person, 60 a minute per team and 200 per memory. **Run `20261230_comment_limits.sql`**
- Admin can appoint a new leader and reset the password. Nobody new can join after a reset until the leader has chosen a new password
- Privacy page: what not to post, and what the app stores about members
- Memory book: the whole trip as one HTML file with photos, captions, places, hearts and comments, readable offline. Phones can send it or save it from the share sheet. In the ⋮ menu, explained before the download and in the tutorial. Memories with more than 7 comments show the first 5 and fold the rest
- Tutorial for the PDF export page, in three languages. Starts the first time the page is opened on a device, and can be reopened from the ? button in the header
- Tutorial that points at the real buttons of the timeline, in three languages. Offered once per device after joining a trip, and always available from the ⋮ menu. It opens that menu to explain each of its items
- Install guide for iPhone/iPad and Android in three languages, opened from a floating button above settings. Only shown on phones and tablets that run the app in a browser
- Privacy page at `/privacy` in Vietnamese, English and Japanese, linked from the footer of every page
- Contact page at `/contact` with email and Zalo, linked from the team code dialog, plus a floating Zalo button on the home page
- Sample trip at `/demo` that anyone can look around without a code, in three languages
- Edit and delete your own memories; short comments on memories
- Share up to 10 photos at once, each with its own caption
- Photo date (from EXIF) and location, with a "By photo date" timeline order. Albums and ZIP files are ordered by photo date
- Offline: seen memories stay readable, and new ones wait in a queue until there is a connection
- CI workflow, database access tests (`supabase/tests`) and `pnpm typecheck`

- **Themed polaroid frames**: every memory photo and polaroid-style card now follows the active mood
  - Each theme tints the frame paper, ink, hairline edge, shadow and washi tape, with optional margin textures (stars, blossom dots, aged vignette) and corner radius
  - Frames alternate between washi tape and a sticker of the theme's accent emoji (`--theme-emoji`, published by `applyTheme`)
  - New `.polaroid-frame` class and `--frame-*` tokens in `src/style.css`; `ImageFrame` gets a `decoration` prop
  - `Tape` on the join card now uses the theme's tape colour
  - Tests: `theme-frames.test.ts` (every theme defines frame tokens with AA-readable text), `image-frame.test.tsx`, `polaroid.test.ts`
- **Themed polaroid frames in the PDF album**: the exported album now draws its memory cards in the frame of the active mood instead of a fixed white polaroid
  - New `src/services/album-frame.ts` reads the `--frame-*` tokens (and `--theme-emoji`) from the document and paints paper, shadows, margin texture (dots, vignette, sheen), hairline edge, washi tape or emoji sticker on the canvas, so a new theme needs no PDF code
  - Captions and the author / date line use the frame ink; tape / sticker alternate by post id exactly like the timeline; text-only cards and the wide long-caption cards are themed too
  - `generateAlbumPdf` takes an optional `frame` argument (defaults to the active theme)
  - Tests: `album-frame.test.ts` (parsers, painting, every registry theme resolves to a drawable frame), `album-pdf.test.ts` (cards use the theme paper / ink / decoration); shared helpers `src/test/canvas-mock.ts` and `src/test/frame-css.ts`
- Snow piles up on the timeline cards while the snow effect is on, and melts slowly when another effect is chosen, faster in the sun

### Changed

- The Nebula and Fire effects, which tinted the whole page, are replaced by Travel and Floating lanterns. Devices that had one of them selected go back to Auto
- Meteor shower no longer looks like rain: a few glowing stars with fading tails cross the screen one after another

### Fixed

- Emoji effects no longer use more and more memory while the app stays open
- Realtime updates now reach every member (Broadcast instead of `postgres_changes`)
- The theme and effect pickers no longer flash a scrollbar and shake while the wheel turns, and their title is no longer stuck to the corner. Arrow keys keep turning the same way past the last item
- The settings and install buttons no longer cover the "Create Album" button on phones
- App updates no longer reload the page while a memory is being written, sent or exported
- Apps installed before this release pick up the new version by themselves instead of waiting for every tab to close
- A new version shows the first time the app is opened after a deploy, instead of the old one first and a reload several seconds later. Offline, only the home page, the timeline and screens opened before are available
- Going back in the browser after joining a team no longer signs the person out and deletes their unsent memories
- Memories no longer repeat when new ones arrive while scrolling; hearts load in one request per page
- Hearts use a random id instead of a browser fingerprint, which similar phones could share
- Cancelling the theme or effect picker restores the previous choice
- The settings hint no longer blocks taps on the button behind it; a wrong team password now shows a message
- A failed photo download no longer ends up as a broken file in the ZIP
- `bg-paper`, `text-paper-text` and `text-paper-text-muted` were never registered with Tailwind, so polaroid frames rendered without a paper background; they are now defined in `@theme inline`
- Moved the `--paper*` defaults before the theme blocks so they no longer override per-theme values

## [1.0.1] - 2026-07-09

### Fixed

- **Image Transformation Fallback System**: Fixed issue where timeline images were broken due to Supabase image transformation being disabled
  - Enhanced error handling in storage service with automatic fallback to non-transformed URLs
  - Created backup function `getPostImageUrlDirect()` for emergency use
  - Added comprehensive test suite covering all scenarios
  - Detailed documentation available in `changelogs/2026-07-09/`

### Added

- Changelogs folder structure organized by date
- Detailed documentation of image function changes
- Summary of all changes made

### Technical Details

- Modified: `src/services/storage.service.ts`
- Modified: `src/features/posts/utils/getPostImageUrl.ts`
- Added: `src/features/posts/utils/__tests__/getPostImageUrl.test.ts`

### Documentation

- See `changelogs/2026-07-09/IMAGE_FUNCTION_CHANGES.md` for detailed technical documentation
- See `changelogs/2026-07-09/SUMMARY_OF_CHANGES.md` for project summary

## [1.0.0] - Initial Release

### Features

- Memory Trip PWA application
- Team-based memory sharing with timeline
- Mobile-first responsive design
- Supabase backend with RLS security
- Netlify Functions for admin operations
- Image upload and compression
- PWA installation support
- Internationalization support
- Theme system with multiple moods
- Export functionality (PDF, ZIP)
- Admin dashboard with team management
