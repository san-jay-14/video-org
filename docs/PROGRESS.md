# Progress

## Intake
- App name: Videorg
- Users: `admin@videorg.test` (stands in for the team until real emails are supplied) and `e2e@videorg.test` (tests). Logins are in `.credentials.local`.
- Supabase: brand new project. Migration applied through the Management API. Public sign-ups disabled and verified.
- R2: bucket `videorg`, Admin Read & Write token, CORS applied from `scripts/r2-cors.json`. Max upload 500 MB.
- Test data: `__e2e__` prefix in the real project and bucket is approved.
- Deploy: not yet. Git: local commits only, brief messages.

## Status
- Phase 1: done. verify green (typecheck, lint, unit, build, e2e smoke); check-env all PASS; fixture present.
- Phase 2: done. 16 RLS and schema tests green; types in src/lib/db-types.ts (npm run gen-types).
- Phase 3: done. 26 e2e tests green (AC-01 to AC-06, RLS); shots reviewed at 1440, 1024, 390.
- Phase 4: done. 38 e2e tests green three runs in a row, incl. real R2 uploads (AC-07 to AC-11), 401 on every API route, server-side validation, purge of abandoned uploads. Cleanup runs as Playwright teardown.

- Phase 5: done. Review page, optimistic comments, realtime. AC-12 to AC-19 green. Perf budgets passed 3 runs in a row at 50 and 300 comments: playback long tasks 0, player renders 0 (budget 2), typing long tasks 0; AC-15 under 150 ms with a 1.5 s delayed insert; AC-18 observed 399 to 984 ms (budget 2000).
- Phase 6: done. Status select, export dialog (Claude prompt and plain text, resolved filter, copy, download), version switching. AC-20 exact-format unit tests (11) plus dialog e2e.
- Phase 7: done. axe (serious or critical) clean on login, empty library, library, upload dialog, review page, composer and export dialog. Keyboard-only pass, offline note retry, failed video state, secret scan of .next/static (N3). Perf: open with 300 comments about 1.1 s (budget 1.5 s), scrub drag 30 steps 0 long tasks. Shots viewed at 1440, 1024 and 390.
- Phase 8: skipped (owner: do not deploy yet).
- Phase 9: done. README, MANUAL_CHECKS, FINAL_REPORT. `npm run verify` green from a fresh clone with `npm ci` (44 unit, 65 e2e). Last green verify 2026-12-11. Pushed to origin/main at the owner's request after Phase 9.
- Follow-up (owner request, 2026-12-11): @mentions, general notes, duplicate-upload check, light and dark themes, stacked version cards, thumbnail shape option, sturdier ad updates. Migration 0002 applied. Committed locally, not pushed.

## Blockers
- Perf budget "open with 300 comments < 1.5 s" is borderline after the 2026-12-11 follow-up: 1.25 to 2.56 s over 8 runs (was about 1.1 s). The machine and Supabase latency were also noisy that day (a login took 17 s once). Not yet diagnosed. Next step: compare against the previous commit on a quiet machine, then profile the review page (server time and CommentText/mentions render). Do not widen the budget. All other tests passed in the last full verify (70 unit, 77 e2e).
