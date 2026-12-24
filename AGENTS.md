# AGENTS.md — MyTradeJournal

Shared instructions for AI coding agents (Claude Code, Codex, Copilot, Cursor, …).
`CLAUDE.md` and `.github/copilot-instructions.md` point here, so keep this file as the single source of truth.

## Working agreement

1. **Plan first.** Before changing code, explore the relevant files and present a short plan. Wait for approval before you make the change.
2. **Stay in scope.** Don't refactor, reformat or rename things the task doesn't need.
3. **Finish with the definition of done** (below). Report anything you couldn't verify.
4. **Never commit secrets or personal data.** `.env*`, broker exports, PDFs and spreadsheets stay local; they are gitignored.

## Definition of done

```bash
npm run type-check   # must pass (vue-tsc)
npm run lint:check   # must report 0 errors (warnings are known debt, don't add new ones)
npm test             # unit tests for pure money/date logic (src/utils/*.test.ts, node --test)
npm run build        # must succeed for changes that touch build/config/routing
```

Unit tests cover only pure logic in `src/utils/` (no test framework: Node's built-in runner). Put P&L and other money rules there, with a test. For UI changes, also run `npm run dev` (http://localhost:5173) and exercise the feature at desktop width and at a 320px mobile width.
CI (`.github/workflows/ci.yml`) runs type-check, lint and tests on every PR and push.

## Project in one paragraph

A trading-journal SPA: users log trades, analyse performance (dashboard, calendar, heatmaps, streaks, drawdowns, NLP/Markov/cohort analytics) and manage several **profiles** (`live | paper | strategy | custom`). Data lives in Firebase Firestore, scoped by `userId` **and** `profileId`, and is cached in memory and in IndexedDB. Deployed to GitHub Pages under the `/MyTradeJournal/` base path (dev uses `/`).

## Stack

Vue 3.5 (`<script setup>`, Composition API) · TypeScript 5.9 strict · Vite 7 · Pinia 3 · Vue Router 4 · Firebase 12 (Auth + Firestore + Analytics). Node 22 in CI.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Dev server, http://localhost:5173, base `/` |
| `npm run dev:prod` | Dev server with production base path |
| `npm run type-check` | `vue-tsc --noEmit` |
| `npm test` | Unit tests (`node --test`, `src/utils/*.test.ts`) |
| `npm run lint:check` / `npm run lint` | ESLint check / autofix |
| `npm run build` | type-check + production build to `dist/` |
| `npm run build:no-check` | Faster build without type-check |
| `npm run preview` | Serve the built `dist/` |

Environment: copy `.env.example` to `.env.local` and fill in the `VITE_FIREBASE_*` values. Agents must not read or print `.env*` files. Production builds (`deploy.yml`) get these values from GitHub Actions **secrets** with the same names. When you add a new `VITE_*` variable, add it to the workflow `env:` block too.

## Code map

```
src/
├── main.js                # App bootstrap (JS)
├── App.vue                # Shell, nav, profile selector
├── router/index.js        # Routes (JS), all lazy-loaded
├── firebase/              # ONLY place that talks to Firestore/Auth
│   ├── config.ts          #   Firebase init + env validation
│   ├── authService.ts     #   Google sign-in
│   ├── profileService.ts  #   profiles collection
│   └── tradeService.ts    #   trades collection (+ caching)
├── stores/                # Pinia (setup-style): auth, profiles, ui; index.ts re-exports
├── composables/           # use*.ts: business logic / derived stats (12 files)
├── components/
│   ├── dashboard/         # Stats grid, equity curve, monthly/weekly breakdowns, heatmap
│   ├── trade/             # TradeForm, TradeHistory, OrderImport (Zerodha CSV page), forms/ sections
│   ├── charts/            # Chart components (hand-rolled SVG/CSS, no chart library)
│   ├── analytics/         # Advanced analytics (cohort, NLP, Markov, stress test, …)
│   ├── auth/              # AuthGuard, LoginPage
│   ├── ui/                # VirtualScroll, LoadingSpinner, EmptyState, …
│   └── *.vue              # Top-level views: Calendar, Heatmap, Statistics, Lessons, Profiles, Calculator
├── types/                 # Shared interfaces (index.ts = Trade etc., profile.ts, nlp.ts, …)
├── utils/                 # cache.ts (TTL+LRU), tradeCalc.ts (P&L, open/closed, booking date, profile ownership; has tests), money.ts (formatINR / formatSignedINR / pnlClass; has tests), logger.ts, dateUtils.ts, …
├── constants/strategies.js
└── styles/
firestore.rules            # Security rules: deploy changes via Firebase console/CLI
public/mtf-securities.json # Zerodha MTF leverage data used by utils/mtfLeverageData.ts
```

Routes: `/dashboard`, `/history`, `/statistics`, `/calendar`, `/heatmap`, `/lessons`, `/profiles`, `/profile-migration`, `/trade`, `/import`, `/trade/edit/:id`, `/calculator`, `/debug`.
Deep links: `/trade?import=kite` redirects to `/import`; `/statistics?view=<tab id>` opens a Statistics view (e.g. `?view=cohort`); `/history?profitability=loss` filters History.

Design tokens (colours, `--font-sans` / `--font-mono`, `--radius-card` / `--radius-control`) and shared classes (`.page-header`, `.page-title`, `.btn-primary`, `.btn-secondary`, `.num`, `.pnl-pos` / `.pnl-neg`, `.chip-mtf`, `.sr-only`) live in `src/styles/theme.css`. Use them instead of hex colours.

## Where to make common changes

| Task | Touch |
|---|---|
| New page | component in `src/components/`, lazy route in `src/router/index.js`, nav link in `App.vue` |
| New stat or metric | a `src/composables/use*.ts` composable, rendered by a component in `dashboard/` or `charts/` |
| New Trade field | `src/types/index.ts` → `src/components/trade/forms/*` → `TradeForm.vue` → `tradeService.ts` (and handle older trades without the field) |
| Firestore query | `src/firebase/*Service.ts` only, never inside components |
| Profile behaviour | `stores/profiles.ts`, `firebase/profileService.ts`, `utils/profileMigration.ts` |
| Broker CSV import | `components/trade/OrderImport.vue` |

## Rules

**Data and security**
- Every Firestore read/write filters by `userId` and, for trades, by `profileId`. Never remove these filters; `firestore.rules` assumes them.
- `tradeService.ts` invalidates its caches on profile switch and on every add/update/delete (`_invalidateTradesCaches()`). New mutation methods must do the same.
- Firestore rejects `undefined` field values: strip them before writing.

**Money and numbers (mandatory)**
- Show all money in the **Indian numbering system**: `₹1,23,456`, `-₹52,302`, `₹12.5 lakh`. Never US grouping, never `₹-500`.
- Use `formatINR()` / `formatSignedINR()` from `src/utils/money.ts` (signed: `+₹1,250`, `−₹52,302`), `formatCurrency()` from `src/components/trade/TradeHistory/tradeHistoryUtils.ts`, or `Intl.NumberFormat('en-IN', …)`.
- Never call `toLocaleString()` without a locale, and never use `'en-US'`. Some older code still does; fix it when you touch it.

**Code style**
- Components: `<script setup lang="ts">`, `<style scoped>`, PascalCase file names, typed `defineProps`/`defineEmits`.
- Stores: setup-style `defineStore('name', () => { … })`, exported as `useXxxStore`.
- Imports use the `@/` alias. Put shared types in `src/types/`.
- Explicit return types on exported functions. No new `any` (it's a lint warning, and we're reducing them).
- Style rules ESLint enforces: no semicolons, single quotes, 2-space indent, no trailing commas, `space-before-function-paren: never`.
- Use `logger` from `utils/logger.ts` instead of `console.*` in new code (`no-console` warns).
- UI must work at a 320px width.

**Don't**
- Don't add runtime dependencies without asking (the bundle is deliberately small: no chart, UI or date libraries).
- Don't edit `dist/`, `dev-dist/` or `node_modules/`.
- Don't trust `docs/archive/`: those are historical fix logs and may describe code that no longer exists.

## Further reading

- `README.md`: user-facing feature overview
- `ROADMAP.md`: planned work
- `docs/README.md`: index of current design docs
- `.tours/`: CodeTour walkthroughs (getting started, component architecture)

## Git

Conventional commits (`feat:`, `fix:`, `refactor:`, `docs:`, `chore:`). `main` deploys to GitHub Pages automatically, so keep it green.

## Shared backtest data (mandatory)

Market data for backtests is shared by all projects in `../backtest-data/`, next to this repo. Read `../backtest-data/README.md` before downloading or looking for price history. Save new downloads there with meaningful folder names and add a README row. Keep results, state and keys in this project, and never point a live bot at that folder.
