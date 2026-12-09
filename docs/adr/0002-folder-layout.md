# 2. Folder layout and layering

Date: 2026-12-09 · Status: accepted

- `src/core/`: shared helpers. Imports only `core/`.
- `src/features/<service>/`: one folder per service. Imports `core/` and its own folder.
- `src/app/`: app-wide wiring that needs to know several features (files shared
  into the app, start-up, UI touches).

`tests/unit/architecture.test.ts` fails if `core/` imports a feature, or a
feature imports `app/`.

When `core/` needs feature behaviour it offers a hook instead of importing it:
`registerCropTarget` (crop result), `onRefresh` (button states), `onLeaveView`
(Unlock PDF wipes passwords), `onBeforeExport`, `onToast`.
