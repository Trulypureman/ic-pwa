# Synly Printing Services: notes for AI coding agents

Offline phone app (PWA) for Synly Trading & Bookstore, Bintulu. Hosted on
GitHub Pages only: no server, no database, nothing uploaded. TypeScript + Vite,
no framework. Read `README.md` (layout) and `GLOSSARY.md` (names) first.

## Commands

- `npm run dev`: dev server
- `npm run check`: typecheck, unit tests, build, browser tests. Must pass before any commit.
- `npm run test:e2e`: browser tests against `dist/` (build first). `APP_DIR=<dir>` serves another folder.
- `npm run format`: Prettier

## Rules

- Do not change what a feature does unless the issue asks for it. The e2e tests
  are the contract; never weaken or skip one to get green.
- Respect the layering in `docs/adr/0002-folder-layout.md` (a unit test enforces it).
- Everything must work offline and on a mid-range Android phone. Load heavy
  libraries lazily (`src/core/load-script.ts`).
- Customer data (IC photos, PDFs, passwords) never leaves the phone.
- Animations must respect `prefers-reduced-motion`.
- UI text: plain English, short, no marketing slogans.

## Agent skills

### Issue tracker

Issues and PRDs live in GitHub Issues for `Trulypureman/ic-pwa`. See `docs/agents/issue-tracker.md`.

### Triage labels

`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single context: `GLOSSARY.md` at the root, decisions in `docs/adr/`. See `docs/agents/domain.md`.
