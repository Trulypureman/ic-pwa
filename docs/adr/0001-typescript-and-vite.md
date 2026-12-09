# 1. TypeScript and Vite, no framework

Date: 2026-12-09 · Status: accepted

## Context

Up to v1.3 the app was one `index.html` with a 100 KB inline script, plus
`app.js` and `qr.js`. It worked well and loaded fast, but finding anything was
hard, and a typo could break every service with no warning.

## Decision

- **TypeScript** so mistakes such as a missing import or a wrong argument are
  caught before the app reaches the shop (`npm run typecheck`).
- **Vite** to bundle `src/` into one small, cached file and to run a dev server.
- **No UI framework.** The screens are plain HTML; the code reads and writes
  the page directly. A framework would add download size and a second thing to
  learn for little gain here.
- The code was moved by a script that split the old file by its own section
  markers and generated the imports, so behaviour stayed identical. The 18
  browser tests passed on the old app first and on the new build after.
- `strict` mode is off for now. Turning it on file by file is good later work.

## Consequences

- Publishing needs a build, so GitHub Actions builds and deploys (ADR 3).
- Some names are still short (`P`, `SO`, `U`); `GLOSSARY.md` explains them.
