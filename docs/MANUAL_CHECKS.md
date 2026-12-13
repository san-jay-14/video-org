# Manual checks

Things the automated tests can't cover. Do these once on your own machine and network before relying on the app.

1. **H.264 playback in desktop Chrome.** Playwright's Chromium cannot decode H.264 or AAC, so the tests use WebM. Upload a real `.mp4` exported from your video tool, open it, and check that it plays with sound, that scrubbing is smooth and that adding a note captures the right frame (AC-12, AC-14, AC-19 with real footage).
2. **Safari playback.** Open the same video in Safari on a Mac or iPhone. Check playback and that the note's frame image is not blank. Frame capture needs the CORS rules on the R2 bucket; a blank frame means the origin is missing from `scripts/r2-cors.json`.
3. **A large upload on your own network.** Upload a file near the limit (`MAX_UPLOAD_MB`). Check the progress bar moves, cancelling works, and the ad shows up in the library afterwards. Nothing the tests do exceeds a few megabytes.
4. **Two real people, two machines.** Add a note on one machine and watch it arrive on the other within a couple of seconds. The tests use two browser sessions on one machine.
5. **Fullscreen.** Press `F` or use the button and make sure the controls and keyboard shortcuts behave in your browser.
6. **Teammate accounts.** After adding each teammate in Supabase, have them sign in once and confirm their name appears on their notes (the name comes from their profile).
7. **Presence and typing, two different people.** Open the same version as two teammates. Each should see the other's initials in the panel header, with an orange ring while they type, and a "<name> is typing" line above the note box. The tests use one login, which never shows itself, so this is covered by unit tests only.
8. **Switzer.** The font loads from Fontshare. Check that headings and notes render in Switzer on your network (a blocker or offline use falls back to the system font).
