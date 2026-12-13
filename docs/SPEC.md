# SPEC: what AdReview does

Private tool for 3 trusted teammates. Equal permissions. Replaces a WhatsApp workflow where a video creator sent ads and reviewers sent back screenshots with notes.

## Vocabulary
- **Ad**: one piece of work. Has a title, a status, an optional collection and one or more versions.
- **Version**: one uploaded video file of an ad (v1, v2, ...).
- **Collection**: a flat group of ads (like a folder). No nesting.
- **Comment**: a note pinned to a timestamp of one version, with a captured frame. It can have replies (one level).
- **Status**: `idea`, `in_progress`, `approved`.

## Functional requirements and acceptance criteria

### Auth
- F1. Email and password login at `/login`. No sign-up page. Session persists across reloads. Logout in the user menu.
  - AC-01: Unauthenticated visit to any page redirects to `/login`.
  - AC-02: Valid login lands on `/`; wrong password shows an inline error, no redirect.
  - AC-03: Public sign-up via the anon key fails.

### Collections
- F2. Create, rename and delete collections from the sidebar. Sidebar shows each collection with its ad count.
- F3. Deleting a collection keeps its ads; they move to "No collection". Confirm dialog says so.
  - AC-04: Create, rename, delete a collection; ads survive deletion with `collection_id` null.

### Ads library
- F4. `/` shows all ads as a grid of cards (16:9 thumbnail, title, status badge, version count, collection name, relative date). `/collections/[id]` shows one collection. Status tabs: All, Ideas, In progress, Approved. Search box filters by title (`?q=`).
- F5. Card menu: Rename, Change status, Move to collection, Delete. Delete removes DB rows, the R2 objects and the frame images, after a confirm dialog.
  - AC-05: Grid shows the right ads per tab, search and collection.
  - AC-06: Status change, move and rename persist after reload.
  - AC-07: Delete removes the R2 object (verify with a HEAD request returning 404).

### Upload
- F6. "Upload" opens a dialog: drop zone or file picker (video/mp4, video/webm, video/quicktime), mode toggle **New ad** or **New version of an existing ad**, title (new ad), collection select with inline "New collection", initial status (default In progress). Shows real upload progress. Reject over `MAX_UPLOAD_MB` with a clear message before uploading.
- F7. Before upload, in the browser from the local file: read duration, generate a thumbnail (JPEG, 640 px wide, taken at min(1s, duration/2)), and upload it to the frames bucket after the video finishes.
- F8. An upload only becomes visible once finished and verified (`ready_at` set). Failed or cancelled uploads leave nothing visible.
  - AC-08: Upload to a chosen collection appears in that collection with a thumbnail.
  - AC-09: "New version" creates v2 under the same ad and switches the review page to it.
  - AC-10: A file over the limit is rejected client-side with no network upload.
  - AC-11: An upload interrupted before completion never appears in any list.

### Review page (`/ads/[id]`, optional `?v=2&t=7.4&c=<commentId>`)
- F9. Layout in DESIGN.md. Player, custom timeline with comment markers, transport controls (play/pause, time display, mute, fullscreen), version select, status select, Export button, Upload new version button.
- F10. Timeline: click or drag to scrub; hover shows time; markers for each open top-level comment; clicking a marker seeks and highlights the comment.
- F11. Shortcuts (ignored while typing in a field): Space play or pause, `C` start a comment, `Esc` cancel, Left or Right ±1 s (Shift ±5 s), `M` mute, `F` fullscreen.
- F12. Deep links: `?t=` seeks on load; `?c=` also scrolls to and highlights that comment.
  - AC-12: Video plays, seeks by click and drag, and shortcuts work.
  - AC-13: Deep link `?t=3` opens at 3 s; `?c=` highlights the comment.

### Comments (flagship)
- F13. Start a comment by clicking the composer or pressing `C`. This pauses the video, **locks the timestamp** and **captures the current frame**. The composer shows the timestamp chip and a frame preview. Enter submits, Shift+Enter inserts a newline, Esc cancels and discards the captured frame.
- F14. The comment appears in the list immediately (optimistic). The frame uploads and the row saves in the background. A failure shows a retry control on that comment, never a blocking error.
- F15. Comments are sorted by timestamp; replies sit under their parent, oldest first. Each shows author, timestamp chip (click to seek), frame thumbnail (click to enlarge), body, relative time.
- F16. Reply (one level), resolve and reopen (any teammate), edit and delete (own comments only; deleting a parent deletes its replies). List filter: Open (default) or All.
- F17. During playback the comment whose timestamp is the latest at or before the playhead is highlighted. With Follow playback on (the default) the list scrolls to it when it is out of view; it never scrolls the page.
- F18. Realtime: a comment, reply, edit, resolve or delete by one user appears for others within 2 s with no reload.
  - AC-14: Adding a comment pauses the video and stores the timestamp and a non-empty frame image.
  - AC-15: The comment row is visible within 150 ms of submit even when the insert request is delayed 1.5 s.
  - AC-16: A failed insert shows a retry on that row; retry succeeds.
  - AC-17: Reply, resolve, reopen, edit, delete behave per F16; others' comments have no edit or delete controls.
  - AC-18: Two browser sessions: a comment added in one appears in the other within 2 s; same for resolve and delete.
  - AC-19: The frame image for a comment loads (HTTP 200, non-zero natural size), which proves canvas capture was not blocked by CORS.
  - AC-19a: Search, #tag chips, the seven filters and the sort toggle narrow and reorder the list (`tests/e2e/chat.spec.ts`; the view logic is unit-tested in `comment-view.test.ts`).
  - AC-19b: J and K (and the Previous and Next buttons) move the playhead to the neighbouring pinned note and highlight it; `/` focuses the search; `?` opens the shortcuts list.
  - AC-19c: A time written in a note (0:06) seeks the video, a #tag in a note filters the list, and Copy link copies `/ads/<id>?v=<n>&c=<comment>`.
  - AC-19d: An unsent note survives a reload per version and is cleared once sent; quick notes fill the field; Pause while typing (off by default) pauses playback on the first key.
  - AC-19e: A captured frame can be marked up (pen, arrow, box) and the marked-up picture is what is saved with the note.
  - AC-19f: Replies beyond three fold to the latest two with a Show earlier replies button.

### Export
- F19. Export dialog from the review page with two tabs and an "Include resolved" checkbox (default off). Both formats are built client-side from the comments in memory (instant). Buttons: Copy, Download `.txt`.
  - AC-20: Output matches the formats below exactly (unit-tested).

**Plain text format**
```
{Ad title} (v{n})
Status: {Idea | In progress | Approved}
Notes: {total shown} ({open} open)
Exported {YYYY-MM-DD HH:mm}

[0:07] Marc: The logo is cut off at the bottom.
    Reply, Sanjay: Agreed, scale it to 90%.
[0:12] Sanjay: Hook feels slow, cut the first second.
```
Timecodes use `m:ss` (`h:mm:ss` from one hour). Notes are sorted by timestamp. Multi-line bodies are indented by four spaces under the first line.

**Claude prompt format**
```
You are helping me revise an AI-generated video ad.

Ad: {title}, version {n}, length {m:ss}
Below are my team's review notes in timeline order. Each has a timestamp and may include replies.

<review_notes>
[0:07] Marc: The logo is cut off at the bottom.
  Reply, Sanjay: Agreed, scale it to 90%.
[0:12] Sanjay: Hook feels slow, cut the first second.
</review_notes>

For each note: (1) say which part of the video it refers to, (2) propose the specific change to make to the generation prompt or edit, (3) flag any notes that conflict. Only address what the notes ask for; do not suggest unrelated changes. Finish with one consolidated revision brief I can paste straight into my video generation tool.
```
When there are no notes, the dialog shows an empty state and disables Copy and Download.

### Non-functional requirements
- N1 Performance: budgets in TESTING.md section 4.
- N2 Accessibility: keyboard reachable, visible focus, labels on icon buttons, AA contrast; zero serious or critical axe violations on every page.
- N3 Security: RLS on every table; presign and delete routes require a signed-in user; server validates input with zod; no secrets in client bundles (a test greps the build output).
- N4 Responsive: desktop first. Below 1024 px the review page stacks (player, then comments). Library works down to 390 px.
- N5 Empty, loading and error states exist for every list and page.

## Out of scope (do not build)
Roles or permissions, sign-up, password reset UI, notifications or email, drawing on frames, in-app video editing, transcoding or HLS, comment attachments, nested collections, drag-and-drop between collections, download-all-frames ZIP, inspiration library, dark theme, analytics.
