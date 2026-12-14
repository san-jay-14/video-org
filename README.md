# Videorg

A private video review platform for a small team that makes AI-generated video ads. Upload a video, watch it, and leave notes pinned to an exact moment. Each note keeps the frame it was written on, so nobody has to guess what "this part" meant.

- Frame-accurate, timestamped comments with a captured frame, replies, resolve and reopen, and realtime updates between teammates.
- Smooth playback: the playhead is driven by one animation frame loop and never goes through React state.
- Notes appear instantly (optimistic) and retry if the network drops.
- Export a version's notes as a prompt for Claude or as plain text.

Stack: Next.js 16 (App Router), Supabase (Postgres, Auth, Realtime, Storage), Cloudflare R2 for video files, Tailwind 4 and shadcn/ui, with a light glass look drawn in CSS only (`glass-surface` and `glass-panel` in `src/app/globals.css`): no WebGL, and only floating panels blur.

## Run it locally

You need Node 22 or newer, and a Supabase project and an R2 bucket (see below).

```powershell
npm ci
copy .env.example .env.local   # then fill in the values
npm run check-env              # validates every credential live and prepares the project
npm run dev                    # http://localhost:3000
```

`npm run check-env` is safe to repeat. It checks each credential against the real service, applies the database migration if the tables are missing, applies `scripts/r2-cors.json` to the bucket, turns off public sign-ups and creates the two seed users (`admin@videorg.test` and `e2e@videorg.test`). Their generated passwords are written to `.credentials.local`, which is git-ignored.

## Environment variables

| Variable | Where it is used | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | browser and server | Public by design. Row level security protects the data. |
| `SUPABASE_SERVICE_ROLE_KEY` | scripts and tests only | Never imported under `src/`. Not needed to run or deploy the app. |
| `SUPABASE_PROJECT_REF`, `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD` | scripts only | Used to apply the migration and generate types. |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` | server only | Used to sign upload and playback URLs and to delete files. |
| `MAX_UPLOAD_MB` | server and upload dialog | Largest accepted video, in megabytes. |
| `NEXT_PUBLIC_APP_NAME` | browser | The name shown in the app. |
| `E2E_EMAIL`, `E2E_PASSWORD` | tests | The seed test user. |

Never put the service-role key, the R2 keys or any token in a `NEXT_PUBLIC_` variable. A test (`tests/e2e/security.spec.ts`) searches the production build for every secret value.

## Test it

| Command | What it does |
|---|---|
| `npm run typecheck` | `next typegen` then `tsc --noEmit` |
| `npm run lint` | ESLint, zero warnings allowed |
| `npm run test:unit` | Vitest: timecode, export formats, comments reducer, active-comment search |
| `npm run build:e2e` | Production build with the render counter used by the performance tests |
| `npm run test:e2e` | Playwright against `next start` on port 3100, real Supabase and R2 |
| `npm run shots` | Screenshots of every page and dialog at 1440, 1024 and 390 px into `.shots/` |
| `npm run shots:dark` | The same screenshots in dark mode, into `.shots/dark/` |
| `npm run verify` | typecheck, lint, unit, `build:e2e`, e2e, in that order |
| `npm run cleanup:e2e` | Removes every `__e2e__` ad, collection, video and image |

The end-to-end tests use real services and name everything they create with the `__e2e__` prefix. They clean up after themselves, and `npm run cleanup:e2e` removes anything left behind. Chromium in Playwright cannot decode H.264, so the test video is WebM; see `docs/MANUAL_CHECKS.md` for what to check by hand.

## Using it

- **Notes:** click the note box to write a general note. Press `C` (or choose Attach frame) to pin a note to the current frame. Type `@` to mention a teammate.
- **Uploads:** if the file name looks like an existing ad, the dialog offers to upload it as a new version.
- **Library:** the thumbnail shape is chosen next to the status tabs. An ad with several versions shows as a stack of up to three cards.
- **Theme:** Light, Dark or System, in the account menu.

## Add a teammate

Public sign-up is off on purpose. In the Supabase dashboard open Authentication, Users, Add user, enter their email and a password, and tick "Auto confirm user". A profile row is created for them automatically, and their name on notes is the part of their email before the @. To show a different name, edit `display_name` in Table Editor, `profiles`. To change a password, use the same Users page.

## Deploy

Deployed at https://video-org.vercel.app (Vercel project imported from this repo; its origin is in `scripts/r2-cors.json` and applied to the bucket). To deploy elsewhere:

1. Create a Vercel project from this repo. Set every variable in the table above except the three `SUPABASE_*` script variables and `E2E_*`. Do not set `SUPABASE_SERVICE_ROLE_KEY`, because the app does not need it.
2. Do not set `NEXT_PUBLIC_E2E_METRICS`. It exists only in builds made by `npm run build:e2e`.
3. Add your production origin to `AllowedOrigins` in `scripts/r2-cors.json`, then run `npm run check-env` to apply it. Playback and uploads talk to R2 directly from the browser and fail without it.
4. In Supabase, Authentication, URL Configuration, set the site URL to your production origin.

## Where things live

- `src/app`: routes and API handlers (`/api/uploads/presign`, `/api/uploads/complete`, `/api/videos/[versionId]/url`, `/api/ads/[id]`)
- `src/components/review`: player, comments, composer, export dialog
- `src/lib`: pure logic (reducer, export, timecode, active comment search) and the Supabase and R2 clients
- `supabase/migrations`: the schema and row level security
- `docs`: spec, design, architecture, decisions and progress
