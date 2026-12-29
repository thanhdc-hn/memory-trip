# Memory Trip Development Documentation

Welcome to the Memory Trip developer documentation. This guide is designed to help new developers understand the project's logic, workflow, and how to contribute to features like themes and effects.

## Documents

New here? Read the [Architecture Overview](./architecture/architecture.md) first, then the [App Flow](./architecture/app-flow.md).

Files ending in `-plan.md` were written before the feature was built. They explain why it works the way it does, but the code may have changed since.

### [`architecture/`](./architecture): how the app is built

- [Architecture Overview](./architecture/architecture.md): core technologies, project structure and the "Cozy & Tactile" design philosophy.
- [App Flow](./architecture/app-flow.md): screens, data access and security layers.

### [`ui/`](./ui): look, language and home page

- [Themes and Effects](./ui/themes-and-effects.md): how moods and weather layers work, and how to add one.
- [Radial Wheel Picker](./ui/radial-wheel-picker.md): the math behind the circular drag and snapping.
- Plans: [theme moods](./ui/theme-moods-plan.md), [ambient effects](./ui/ambient-effects-plan.md), [radial wheel picker](./ui/radial-wheel-picker-plan.md), [home page](./ui/home-page-upgrade-plan.md), [languages](./ui/i18n-plan.md).

### [`timeline/`](./timeline): posts and trips

- Plans: [timeline upgrade](./timeline/timeline-upgrade-plan.md), [closing trips and post limits](./timeline/trip-close-and-post-limit-plan.md), [team leader and passwords](./timeline/team-leader-password-plan.md) (Vietnamese).

### [`export/`](./export): saving memories

- Memory book (offline HTML file): `src/services/memory-book.service.ts` loads the trip, `memory-book-html.ts` holds the markup.
- Plans: [PDF album](./export/memory-album-export-plan.md), [photo ZIP](./export/download-photos-zip-plan.md).

### [`operations/`](./operations): releases and upgrades

- [Supabase upgrade checklist](./operations/supabase-upgrade-checklist.md) (Vietnamese).
- [Upgrade progress](./operations/improvement-progress.md) (Vietnamese).
- [Self-hosting and deployment](../DEPLOY.md).

## Common Tasks

### How to add a new Theme?

1.  Register the theme in `src/components/theme/themes.ts`.
2.  Add CSS variables in `src/style.css` under a `[data-theme='your-id']` block.
3.  See [Themes and Effects](./ui/themes-and-effects.md#adding-a-new-theme) for details.

### How to add a new Ambient Effect?

1.  Register the effect in `src/components/effects/effects.ts`.
2.  Add configuration in `src/components/effects/effect-configs.ts`.
3.  See [Themes and Effects](./ui/themes-and-effects.md#adding-a-new-effect) for details.

### How to edit UI components?

- We use **Tailwind CSS** for styling.
- Follow the "Summer Scrapbook" concept: use rounded corners, soft shadows, and subtle rotations.
- Refer to `theme-effect.md` in the root directory for the aesthetic guidelines.

## Code Quality

- **Testing:** We use `vitest` and `React Testing Library`. Run tests with `pnpm test`.
- **Linting:** Pre-configured with ESLint and Prettier. Please ensure your editor supports these or run `pnpm lint` before submitting.

---

_Created to help you build beautiful memories._
