# Contributing

Short guide for whoever looks after this app next.

## The golden rule

The shop uses this app every day. **Never change what a feature does by
accident.** The browser tests in `tests/e2e` use every service the way a
person would; if they pass, the features still work.

## Making a change

1. `npm run dev` and open the address it prints (use your phone on the same Wi‑Fi
   with `npm run dev -- --host`).
2. Find the code: each service has its own folder in `src/features/`. The file
   header says what it does. Shared pieces are in `src/core/`.
3. Make the change. Keep it small.
4. `npm run check`. Fix anything red.
5. Commit with a message that says _why_, e.g. `Stamp: allow 9 text lines (customers asked)`.
6. Push. GitHub tests it again and publishes it.

## Adding a new service

1. Make `src/features/<name>/<name>.ts` with an `init()` that wires the screen.
2. Add its screen to `index.html` (copy an existing `<div class="view">`).
3. Add it to `VIEWS` and `TTL` in `src/core/nav.ts` and a button on the home screen.
4. Call its `init()` from `src/main.ts`.
5. Add a test in `tests/e2e/`.

## Code style

- Prettier formats the code: `npm run format`.
- Name things after what the shop calls them (see `GLOSSARY.md`).
- Comments explain _why_, not _what_.
- Respect "reduce motion" for any animation (`prefers-reduced-motion`).

## Where work is tracked

GitHub Issues. Labels: `needs-triage` (new), `needs-info`, `ready-for-agent`,
`ready-for-human`, `wontfix`.
