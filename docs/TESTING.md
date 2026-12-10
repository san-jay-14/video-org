# TESTING and the feedback loop

You have no human reviewer. These tests and screenshots are your reviewer. Treat a red test as a real bug.

## 1. Commands (create these npm scripts in Phase 1)

| Script | Does |
|---|---|
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint, zero warnings allowed |
| `npm run test:unit` | Vitest |
| `npm run build` | `next build` |
| `npm run test:e2e` | Playwright against `next start` on port 3100 (Playwright `webServer` starts it; use the production build) |
| `npm run shots` | Playwright project `shots`: runs the main flows and saves PNGs to `.shots/` at 1440x900, 1024x768 and 390x844 |
| `npm run verify` | typecheck, lint, test:unit, build, test:e2e, in that order, stopping at the first failure |
| `npm run cleanup:e2e` | removes all `__e2e__` data from DB, R2 and Storage |

`verify` must pass from a clean clone. E2E runs with one worker unless tests are isolated.

## 2. The loop (apply at every step)
1. Write or update the test **first** for what you're about to build (pure logic: unit; behaviour: e2e).
2. Implement until it passes.
3. Run the whole `verify`, not just the new test. Regressions count.
4. For UI changes: `npm run shots`, then Read the PNGs and judge them against DESIGN.md section 7. Write one line per defect you see, fix, re-shoot.
5. Diagnose failures from evidence: Playwright traces (`trace: 'retain-on-failure'`), console errors, network log, screenshots. Don't guess. Don't add arbitrary sleeps; use `expect.poll` and web-first assertions.
6. A flaky test is a bug in the test or the app. Fix the cause. Don't retry-loop it to green and don't mark it skipped.
7. After 3 green runs in a row for performance tests, record the numbers in `docs/PROGRESS.md`.

## 3. Test catalog

**Unit (Vitest)**
- `timecode`: 0 to `0:00`, 7.4 to `0:07`, 65 to `1:05`, 3605 to `1:00:05`; negative and NaN clamp to `0:00`.
- `export`: plain text and Claude prompt match SPEC F19 exactly, including multi-line bodies, replies, ordering, resolved filter, empty case.
- `comments-reducer`: optimistic add, server confirm by same id (no duplicate), failure then retry, realtime insert of an unknown id, realtime echo of a known id, update, delete (parent deletes children), sorted by timestamp then created time.
- active-comment search: binary search returns the latest comment at or before t, or none.

**E2E (Playwright, Chromium, real Supabase and R2)** map to the ACs in SPEC.md. Name each test with its AC id, for example `test('AC-15 optimistic comment under slow insert', ...)`. Setup:
- Global setup logs in as the e2e user via the UI once and saves `storageState`.
- A helper uploads `tests/fixtures/sample.webm` through the API or the UI and returns the ad id. All titles start with `__e2e__`.
- Global teardown runs `cleanup:e2e`.

Specific tests worth getting right:
- **AC-15**: with `page.route('**/rest/v1/comments*', ...)` delay POST by 1500 ms; after pressing Send, assert the comment text is visible in under 150 ms (measure with `performance.now()` in the page around the click and the mutation).
- **AC-16**: make the POST fail (`route.abort()`), assert a retry control on that row, unroute, click retry, assert saved.
- **AC-18**: two browser contexts logged in as the same user; add, resolve, delete in A; `expect.poll` in B with a 5 s timeout (the spec says 2 s; use a 5 s ceiling for CI noise but log the observed time and keep it under 2 s in 3 consecutive runs).
- **AC-19**: after adding a comment, fetch the frame's signed URL, assert HTTP 200 and `image.naturalWidth > 0` in the page. This proves CORS and canvas capture work.
- **AC-11**: start an upload, abort the PUT mid-way (`route.abort()` on the R2 host), assert nothing appears in the library after reload.
- **Security**: unauthenticated `fetch` to each API route returns 401; production build contains no secret values.
- **axe**: run `@axe-core/playwright` on login, library, empty library, review page, upload dialog, export dialog.

## 4. Performance budgets (hard requirements)

Measured in Playwright with the production build, Chromium, 1440x900, on the e2e fixture with **50 seeded comments**, then again with **300**.

| Metric | How | Budget |
|---|---|---|
| Playback long tasks | `PerformanceObserver({type:'longtask'})` installed with `addInitScript`; play 8 s | 0 tasks over 50 ms |
| Player re-renders during playback | When `NEXT_PUBLIC_E2E_METRICS=1`, a tiny dev counter increments per render of the Player component and is exposed on `window.__renders`; play 5 s | at most 2 renders |
| Comment submit to visible | AC-15 | under 150 ms, even when insert is delayed |
| Typing latency in composer | type 60 characters with 0 delay, measure long tasks | 0 over 50 ms |
| Scrub drag | drag the playhead across the bar in 30 steps, long tasks | 0 over 50 ms |
| Opening the review page with 300 comments | navigation to comments visible | under 1.5 s on localhost |
| Realtime delivery | AC-18 | under 2 s observed |

If a budget fails: profile (Chrome tracing through Playwright, or `performance.measure` marks), find the cause, fix the cause. Common causes: state set in a `timeupdate` or rAF handler, un-memoised rows, context value changing every frame, layout thrash from reading `offsetWidth` in the loop, signing URLs one at a time. Never relax a number to pass.

`NEXT_PUBLIC_E2E_METRICS` must be unset in production deploys.

## 5. The test video fixture
Playwright's bundled Chromium cannot decode H.264 or AAC, so the fixture is WebM. Create it with `scripts/make-fixture.sh`:

```bash
mkdir -p tests/fixtures
ffmpeg -y -f lavfi -i testsrc2=size=1280x720:rate=30 -t 8 \
  -c:v libvpx-vp9 -b:v 800k -pix_fmt yuv420p tests/fixtures/sample.webm
```
Commit it (it is small). Real H.264 mp4 playback in desktop Chrome is a manual check in `docs/MANUAL_CHECKS.md`.

## 6. Reporting
Keep `docs/PROGRESS.md` current with: phase, status, last green verify time, performance numbers, blockers with what you tried. Keep `docs/DECISIONS.md` as a dated list. A future session (or the owner) must be able to resume from these two files alone.
