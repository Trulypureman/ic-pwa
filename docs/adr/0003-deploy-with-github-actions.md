# 3. Test, then publish with GitHub Actions

Date: 2026-12-09 · Status: accepted

The app stays on GitHub Pages only (no server, no database). Because it now
needs a build, Pages is set to deploy from GitHub Actions. The workflow runs
the type check, unit tests, build and browser tests, and publishes only if all
pass. The build writes the service worker's file list and version, so phones
pick up each release by themselves.
