# BUILD_PLAN

Each phase ends with an **exit gate**. Don't start the next phase until every item is true. After each phase: `npm run verify` green, `docs/PROGRESS.md` updated, one git commit.

## Phase 0: Intake
Follow `docs/INTAKE.md`. Exit gate: all required live checks pass and the owner has confirmed the secrets file is filled. (The scripts for those checks are written in Phase 1; run intake questions first, then build the scripts, then run the checks.)

## Phase 1: Scaffold and tooling
1. This folder already holds kit files. Scaffold Next.js into a temporary sibling folder (`npx create-next-app@latest ../adreview-tmp --ts --tailwind --eslint --app --src-dir --use-npm --import-alias "@/*"`), then move everything into this folder **without overwriting** `CLAUDE.md`, `docs/`, `.claude/`, `.env.example`, `supabase/`. If the scaffold generated its own `AGENTS.md` or `CLAUDE.md`, discard those. Merge `.gitignore` so it also ignores `.env*.local`, `.credentials.local`, `.shots/`, `playwright-report/`, `test-results/`. Delete the temp folder.
2. `git init`, first commit.
3. Install the stack from ARCHITECTURE.md. Run `npx shadcn@latest init` and add: button, input, textarea, dialog, alert-dialog, dropdown-menu, select, tabs, tooltip, skeleton, checkbox, avatar, sonner (use the CLI defaults for the installed Tailwind version).
4. Apply the design tokens and Inter from DESIGN.md section 1. Replace the starter page with a blank shell.
5. Set up Vitest, Playwright (`npx playwright install chromium`), axe. Write the npm scripts listed in TESTING.md section 1.
6. `scripts/make-fixture.sh`, `scripts/r2-cors.json` and `tests/fixtures/sample.webm` are already provided (the migration and fixture were verified before handoff). Re-run the script if the fixture is missing.
7. Write `scripts/check-env.mjs` per INTAKE.md 0.4. Run the intake checks now (users, migration, CORS, sign-ups).
8. Add the security headers in `next.config`.

Exit gate: `npm run verify` green on the blank shell; check-env all PASS; fixture exists; Playwright launches Chromium and loads `/login` (can be a stub).

## Phase 2: Database and RLS
1. Migration applied (done in Phase 1 via check-env). Confirm tables, policies, bucket and realtime publication exist.
2. Write `tests/e2e/rls.spec.ts` (or a node script run by verify): with the anon key and no session, selects on every table return no rows or an error; with the e2e user, CRUD works; deleting another user's comment affects 0 rows; sign-up with the anon key fails (AC-03).
3. Generate TypeScript types for the schema (Supabase CLI `gen types` or hand-written; keep them in `src/lib/db-types.ts`).

Exit gate: RLS tests green.

## Phase 3: Auth, shell and collections
1. Supabase clients (browser, server, middleware), `/login`, logout, route protection.
2. App shell per DESIGN.md section 2: sidebar with collections and counts, top bar, user menu.
3. Collections: create, rename, delete (with the confirm text from F3).
4. Library pages `/` and `/collections/[id]` with status tabs, search, empty and loading states. Cards read from the database; thumbnails use batched signed URLs (placeholder until Phase 4).
5. Card menu actions: rename, change status, move, delete (the R2 part comes in Phase 4).

Exit gate: AC-01 to AC-06 pass; `npm run shots` pages match the DESIGN checklist.

## Phase 4: Storage and upload
1. `lib/r2.ts` with the gotchas from ARCHITECTURE.md. API routes `presign`, `complete`, `videos/[id]/url`, `ads/[id]` DELETE, all with zod and auth.
2. `videoMeta.ts`: from a `File`, read duration and capture a 640 px thumbnail using a hidden video element and an object URL.
3. Upload dialog per F6 to F8, with XHR progress, cancel, and the collection select with inline create.
4. Navigate to the review page on success (the page can be a stub until Phase 5).
5. Cleanup helper `scripts/cleanup-e2e.mjs` that deletes everything prefixed `__e2e__` from the database, R2 and Storage. Run it in e2e teardown.

Exit gate: AC-07 to AC-11 pass, including a HEAD on R2 after delete. No orphaned `__e2e__` data remains.

## Phase 5: Review page, the flagship
Split in four sub-steps; each has its own mini gate and commit.

**5a Player and timeline.** Server component loads ad, versions, comments. Client player per DESIGN section 6 rules 1, 2 and 7: rAF loop with refs, custom timeline with scrub and markers, transport controls, shortcuts, deep links. Gate: AC-12, AC-13; the "render count" metric from TESTING.md section 4 is within budget.

**5b Comments (single user).** `comments-reducer.ts` with unit tests first (add, confirm, fail, retry, edit, resolve, delete, dedupe, ordering). Composer with timestamp lock and frame capture, optimistic submit, background frame upload then insert, retry, replies, resolve and reopen, edit and delete, filter, active-comment highlight, frame preview lightbox. Gate: AC-14 to AC-17, AC-19.

**5c Realtime.** Channel subscription, dedupe by id, handling of insert, update and delete events, reconnection (resubscribe and refetch on `SUBSCRIBED` after a drop), frame URL signing for incoming comments. Gate: AC-18 with two browser contexts.

**5d Performance hardening.** Run the performance suite (TESTING.md section 4) with 50 and 300 seeded comments. Profile and fix until all budgets pass 3 runs in a row. Don't loosen the budgets. Gate: AC-15 and all perf tests.

## Phase 6: Status, export and library actions
1. Status select on the review page (persists, shows in the library).
2. `export.ts` and `timecode.ts` with unit tests using the exact examples from SPEC.md (include a multi-line body, a reply, resolved filtered out and in, and an empty case).
3. Export dialog with tabs, include-resolved checkbox, Copy and Download.
4. Version switching UX (select in the header, `?v=`), "New version" button opens the upload dialog pre-set to that ad.

Exit gate: AC-20 and the remaining ACs green.

## Phase 7: Polish and audit
1. Run `npm run shots` at 1440, 1024 and 390 widths for every page and dialog state. View each image. Fix every item that fails the DESIGN.md checklist. Repeat until clean.
2. axe on every page: zero serious or critical.
3. Keyboard-only pass: tab through login, library, upload dialog, review page, export dialog; all reachable and operable with visible focus.
4. Empty, loading and error states (kill the network in one test to check the comment retry and the video error state).
5. Grep the production build for secrets (N3).

Exit gate: all of the above plus `npm run verify` green on a fresh clone (`git clone` into a temp dir, `npm ci`, then verify).

## Phase 8: Deploy (only if the owner said yes in intake)
1. Deploy to Vercel with the CLI, set env vars (never `SUPABASE_*` service keys unless a route needs them; the app doesn't need the service-role key, so don't set it).
2. Add the production origin to the R2 CORS file and re-apply it (or print for the owner if the token isn't Admin).
3. Run the smoke tests against the production URL: login, upload the fixture, comment, export, delete. Clean up the data afterwards.

Exit gate: smoke tests green on production. Skip this phase entirely if the owner said no.

## Phase 9: Finish
1. `README.md`: what it is, env vars, run locally, test commands, deploy notes, how to add a teammate (Supabase dashboard, Authentication, Add user) and how to set the 3 R2 CORS origins.
2. `docs/MANUAL_CHECKS.md`: the short list of things to eyeball by hand (real Chrome playback of an H.264 mp4, Safari playback, a large file upload on the owner's own network).
3. `docs/FINAL_REPORT.md`: what was built, decisions, known limits, any manual step left (for example disabling sign-ups by hand if the token wasn't provided), and the owner's login emails (never the passwords; point to `.credentials.local`).
4. Push to the git remote only if the owner gave one in intake.
5. Final reply to the owner: five lines at most (what works, how to start it, where the credentials file is, the manual checks, any open item).
