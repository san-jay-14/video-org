# Final report: Videorg

## What was built

A private video review app for a three-person team. Everything in `docs/SPEC.md` is built except deployment, which you asked to hold.

- **Sign in** with email and password. Public sign-up is off and verified. Signed-out visitors are sent to the login page.
- **Library**: ads with thumbnails, status tabs (Ideas, In progress, Approved), search, collections with counts, rename, move, change status and delete.
- **Upload**: drag and drop or choose a file (MP4, WebM or MOV up to 500 MB), as a new ad or a new version. Direct to R2 with a progress bar and Cancel. A cancelled or failed upload never shows up anywhere, and abandoned ones are cleaned up.
- **Review page**: custom player and timeline with comment markers, click and drag to scrub, hover time, keyboard shortcuts (Space, C, Esc, arrows, Shift+arrows, M, F), deep links (`?v`, `?t`, `?c`), version select, status select.
- **Comments**: press C to pause, lock the time and capture the frame. The note appears at once and saves in the background, with Retry on failure. Replies, resolve and reopen, edit and delete on your own notes, an Open or All filter, the active note highlighted during playback, click a frame to enlarge. Teammates' changes arrive in under a second without reloading.
- **Export**: a Claude prompt or plain text, with or without resolved notes, to copy or download.

## How it was verified

- 44 unit tests and 65 end-to-end tests against the real Supabase project and R2 bucket, all green from `npm run verify`, and green again from a fresh `git clone` and `npm ci`.
- Every acceptance criterion AC-01 to AC-20 has an automated test. The two that could only be partly automated, real H.264 playback and Safari, are in `docs/MANUAL_CHECKS.md`.
- Performance budgets passed three runs in a row at 50 and 300 comments: no long tasks during playback, typing or scrubbing, no player re-renders while playing, a note visible in under 150 ms while the save is delayed 1.5 s, and 300 comments open in about 1.1 s (budget 1.5 s). Numbers are in `docs/PROGRESS.md`.
- axe finds no serious or critical issues on login, the library (empty and full), the upload dialog, the review page, the composer and the export dialog. A keyboard-only run covers login, the library, the upload dialog, the review page and the export dialog.
- A test searches the production build for every secret value. None is shipped to the browser.
- Screenshots of every page and dialog were reviewed at 1440, 1024 and 390 px against the design checklist.

## Decisions

Every choice the documents didn't settle is a dated line in `docs/DECISIONS.md`. The ones worth knowing:

- Frame upload and the note's save run at the same time so teammates see a note sooner; the image can appear a moment after the text.
- The proxy and the main pages check the sign-in token locally (`getClaims`) instead of asking Supabase each time. Routes that write still ask Supabase. A removed teammate keeps access until their token expires, at most an hour.
- Dialogs return keyboard focus to the button that opened them.
- Comment frames are uploaded once and never overwritten, because the storage bucket has no update policy.

## Known limits

- **Not deployed.** Local commits only; nothing has been pushed to `origin`.
- Only `admin@videorg.test` and `e2e@videorg.test` exist. Real teammates still need adding (README, "Add a teammate").
- A comment's frame can show for the author a moment before teammates see it.
- Notes are plain text: no mentions, attachments or drawing on the frame.
- The "empty library" accessibility test skips itself once real ads exist, because the real library can't be emptied for a test.
- Resolved notes have no marker on the timeline, as designed; switch the filter to All to see them.

## Left for you

1. **Roll the Cloudflare API token** that was pasted into the `R2_BUCKET` variable at the start. It appeared once in my output while I was debugging, so treat it as exposed. The bucket variable has been corrected to `videorg`.
2. Do the checks in `docs/MANUAL_CHECKS.md`, mainly a real H.264 MP4 in Chrome and Safari.
3. Add your teammates in Supabase and give them their passwords.
4. When you want it live: follow "Deploy" in the README (Vercel project, environment variables, add the production origin to the R2 CORS file).

## Logins

- Admin: `admin@videorg.test`
- Test user: `e2e@videorg.test`

Passwords are in `.credentials.local` (git-ignored, never committed).
