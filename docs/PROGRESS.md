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
- Follow-up (owner request, 2026-12-12): always-open note box with a Remove button on the attached frame, profile row at the bottom of the sidebar, no search on the review page, and a Liquid Glass restyle for light and dark. Glass is used on the library, upload and sign-in pages; the review page keeps plain controls and dialogs so playback stays smooth. verify green apart from the perf note under Blockers. Committed locally, not pushed.
- Follow-up (owner request, 2026-12-13): profile menu painted again (default glass trigger with explicit colours), upload dialog without scrollbars, glass inputs and collection menu so library pages are consistent, gold theme replacing blue.
- Follow-up (owner request, 2026-12-13): glass kit removed on every page, replaced by a CSS-only glass look (see DECISIONS).

- Follow-up (owner request, 2026-12-13): new palette (orange, purple, yellow on #181818) and Switzer across the app, dark by default; flatter, calmer controls (smaller radii, hover and press states); the comment panel rebuilt with search, filters, sort, tags, note stepping, follow playback, drafts, frame mark up, presence and a shortcuts dialog (see DECISIONS).
- Deploy (owner request, 2026-12-14): live at https://video-org.vercel.app. R2 CORS now allows that origin. Still to do by hand: Supabase, Authentication, URL Configuration, site URL.
- Follow-up (2026-12-14): pink and mauve palette on pure black with gradient buttons and tinted sidebar and top bar; Switzer served through /fonts; card submenus portalled; library tabs and shape switch in the browser; full screen fills the screen; Slack-style comment panel. Full e2e 94 passed, 1 skipped; perf open with 300 comments 936 ms. On a slow network the same test took 2.0 to 2.5 s on both the old commit and this one, so that budget depends on the connection.

## Blockers
- Perf budget "open with 300 comments < 1.5 s" fails intermittently on 2026-12-11. Cause: network latency to Supabase, not the follow-up code. Same test, 5 runs each: previous commit 5ff5aee 1.35 to 1.98 s (median 1.68), current 1.76 to 2.25 s (median 1.92); earlier the same day 1.1 to 1.4 s. Raw Supabase round trips that day ranged 63 to 472 ms. The page makes two serial network phases (the query batch, then frame signing). Budget not widened. Re-check on a quiet network; if it still fails, move frame signing into the first batch.
