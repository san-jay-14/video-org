# DESIGN: UI system

Goal: a clean, classy, premium, Vimeo-like product. Quiet and spacious: white surfaces, thin borders, one accent, generous whitespace. Do not copy Vimeo's logo or branding; copy its calm. No funky designs.

## 1. Tokens (define as CSS variables, map in Tailwind and shadcn theme)

| Token | Value |
|---|---|
| `--bg` | `#FFFFFF` |
| `--bg-subtle` | `#F7F8FA` (sidebar, panels, hover) |
| `--border` | `#E5E8EC` |
| `--border-strong` | `#D0D5DB` |
| `--text` | `#14181F` |
| `--text-muted` | `#5B6573` (check AA on white) |
| `--accent` | `#1769E0` (primary buttons, links, focus ring, active nav) |
| `--accent-hover` | `#1259C2` |
| `--accent-subtle` | `#EAF2FD` (active nav bg, active comment bg) |
| `--danger` | `#C62828` |
| status idea | text `#5B6573` on `#EEF0F3` |
| status in progress | text `#8A5A00` on `#FFF4DB` |
| status approved | text `#17693A` on `#E3F4EA` |

- Font: **Switzer** (Fontshare hosted CSS), weights 400, 500, 600, 700. Base 14 px, line-height 1.5. Page titles 24/600, section titles 16/600, small 12.
- Spacing: 4 px base, use 4, 8, 12, 16, 24, 32, 48.
- Radius: 8 px cards and dialogs, 6 px inputs and buttons.
- Shadow: none on cards. Only popovers, dropdowns and dialogs get `0 8px 24px rgba(20,24,31,0.12)`.
- Motion: 120 to 160 ms ease-out on hover and focus only. Dialogs fade and scale 0.98 to 1. Nothing else animates. Respect `prefers-reduced-motion`.
- Icons: lucide-react, 16 px in controls, 1.5 px stroke.
- Focus: 2 px accent ring with 2 px offset on every interactive element. Never remove outlines without replacing them.

## 2. App shell

```
+-----------+--------------------------------------------------------------+
| AdReview  |  [ search ads...                      ]        [ Upload ] (S)|
|           +--------------------------------------------------------------+
| All ads   |  Collections / Spring launch                                 |
| ---------|  [All] [Ideas] [In progress] [Approved]                      |
| COLLECTIONS                                                              |
|  Spring 4 |  +--------+ +--------+ +--------+ +--------+                 |
|  Brand  2 |  | thumb  | | thumb  | | thumb  | | thumb  |                 |
|  + New    |  | title  | | title  | | title  | | title  |                 |
|           |  | badge  | | badge  | | badge  | | badge  |                 |
+-----------+--------------------------------------------------------------+
```
- Sidebar 240 px, `--bg-subtle`, right border. Active item uses `--accent-subtle` and accent text. Collapses to a sheet below 1024 px.
- Top bar 56 px, bottom border. Search is 320 px wide on desktop. Upload is the only filled primary button on the screen. (S) is the user menu with initials avatar.
- Grid: `repeat(auto-fill, minmax(280px, 1fr))`, 24 px gap. Max content width 1400 px.
- Card: 16:9 thumbnail with 8 px top radius, 12 px padding below with title (500, one line, ellipsis), then a row with the status badge and `v3 · 2 days ago`. A `...` menu button appears on hover and on focus. Hover: border goes to `--border-strong`. No lift effect.

## 3. Review page (flagship)

```
+----------------------------------------------------------------------------------+
| < Spring launch / Hook test    [v2 v]  [In progress v]      [Export] [New version] |
+------------------------------------------------------------+---------------------+
|                                                            | Comments   [Open v] |
|                    VIDEO (16:9, max height 70vh)           |---------------------|
|                                                            | [frame] 0:07  Marc  |
|                                                            |  The logo is cut... |
+------------------------------------------------------------+   Reply  Resolve   |
| > 0:07 / 0:15  [=====o=====|==|==========]   [mute] [full] |---------------------|
|              markers sit on the bar                        | [frame] 0:12 Sanjay |
|                                                            |  Hook feels slow    |
+------------------------------------------------------------+                     |
                                                             |---------------------|
                                                             | 0:09 [ Add a note ] |
                                                             | [frame preview]  [Send]|
                                                             +---------------------+
```
- Two columns: player column flexible, comments panel **360 px fixed**, full height under the header, its own scroll, composer pinned to the bottom. Column gap 0, a 1 px border between.
- Video sits on `#0B0D10` letterbox only; everything else stays light. Player controls are below the video, not overlaid, so they never hide content a reviewer is judging.
- Timeline: 6 px track (10 px on hover), accent fill, 12 px circular playhead that appears on hover and while dragging. Comment markers are 8 px dots with a white ring, sitting on the track; hover shows a tooltip with timestamp and first 60 characters. Resolved comments have no marker.
- Comment item: avatar initials (24 px), name (500), timestamp chip (mono-ish tabular numbers, accent text on `--accent-subtle`, clickable), 96 x 54 px frame thumbnail, body (14 px), then small actions: Reply, Resolve, and a `...` menu (Edit, Delete) shown only on own comments. Active (current playhead) comment has `--accent-subtle` background and a 2 px accent left border.
- Composer states: idle (single-line field "Add a note at the current time"), active (timestamp chip, frame preview, multiline field, Cancel and Send buttons). Send is disabled for empty text.
- Below 1024 px: panel moves under the player with the composer at its bottom, page scrolls normally.

## 4. Other surfaces
- **Upload dialog** (520 px): drop zone with dashed `--border-strong` border, then fields stacked with 16 px gaps, footer with Cancel and Upload. During upload: file name, a 4 px progress bar, percent, Cancel. On success the dialog closes and navigates to the review page.
- **Export dialog** (640 px): two tabs (Claude prompt, Plain text), a read-only monospace text area (12.5 px) in `--bg-subtle`, the "Include resolved" checkbox, footer with Download and Copy. Copy shows "Copied" for 1.5 s.
- **Menus** (shadcn DropdownMenu), **dialogs** (shadcn Dialog), **toasts** (sonner, bottom-right, short messages), **confirm** (AlertDialog with a clear destructive button).
- **Login**: centered 360 px card on `--bg-subtle`, app name, two fields, one primary button. Nothing else.
- **Empty states**: one line of muted text, one primary action, no illustrations.
- **Loading**: skeleton shapes matching the final layout (cards, comment rows). Never a lone spinner for page loads.

## 5. Copy
Short, plain, sentence case. "Upload", "New version", "Add a note at the current time", "No notes yet. Press C while watching to add one." No exclamation marks, no emoji.

## 6. Interaction and performance rules (enforced by tests)

1. **Playback time is never React state.** The `video` element is the source of truth. A single `requestAnimationFrame` loop reads `currentTime` and writes the playhead via `transform` and the time label via `textContent` using refs. No `timeupdate` handler sets state.
2. **Active comment** is found by binary search on the sorted timestamps inside that loop; React state is set only when the active id changes.
3. **Comments are optimistic.** The client generates the comment `id` (`crypto.randomUUID()`), so the realtime echo is deduped by id. State lives in a `useReducer`; rows are `React.memo` keyed by id.
4. **The submit path does no awaited work before the UI updates.** Dispatch first. Frame upload and insert happen after.
5. **Frame capture** happens synchronously when the composer opens: draw the video to a canvas (max 1280 px wide), `toBlob('image/jpeg', 0.8)`; keep the blob and an object URL for the preview. Revoke object URLs when no longer needed.
6. **No layout shift:** thumbnails and frames have fixed aspect-ratio boxes; skeletons match final sizes.
7. **Video**: `preload="metadata"`, `playsInline`, `crossOrigin="anonymous"`, one presigned URL per version cached in memory and refreshed once on a 403.
8. **Signed image URLs** for frames and thumbnails are fetched in batches (`createSignedUrls`) and cached for the session.
9. **Lists** of comments are not virtualised below 300 items. Don't add libraries for that.
10. Long lists and heavy work never block input: nothing above 50 ms on the main thread during playback or while typing a comment.

## 7. Visual review checklist (use on every `npm run shots` pass)
- [ ] Only white, `--bg-subtle` and the video letterbox as large surfaces; no stray colours
- [ ] One filled primary button per view
- [ ] Text never touches borders; 16 px minimum padding in panels
- [ ] Card titles truncate on one line; no overflow anywhere at 1440, 1024 and 390 px widths
- [ ] Review page: the whole player, timeline and composer are visible without page scroll at 1440 x 900
- [ ] Timeline markers don't overlap the playhead label; tooltips stay inside the viewport
- [ ] Status badges use the three defined colour pairs
- [ ] Focus rings visible; icon buttons have accessible names
- [ ] Empty, loading and error states look intentional
