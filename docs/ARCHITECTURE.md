# ARCHITECTURE

## Stack (fixed)
- **Next.js** (latest stable, App Router, TypeScript strict) and React
- **Tailwind CSS** and **shadcn/ui** (Radix primitives) with **lucide-react**, **sonner** for toasts, **Inter** via `next/font`
- **Supabase**: Postgres, Auth (email and password), Realtime, Storage (private `frames` bucket for JPEGs). Libraries: `@supabase/supabase-js`, `@supabase/ssr`
- **Cloudflare R2** for video files via `@aws-sdk/client-s3` and `@aws-sdk/s3-request-presigner`
- **zod** for input validation
- Tests: **Vitest**, **Playwright**, **@axe-core/playwright**
- npm as the package manager

Anything else needs a line in `docs/DECISIONS.md`.

## Why this split
Videos are large and must stream with range requests and free egress, so they live in R2 and the browser talks to R2 directly through presigned URLs. Small things (frames, thumbnails) and all data live in Supabase, where RLS and Realtime are built in. The Next.js server only signs URLs and deletes objects; it never proxies video bytes.

## Folder structure
```
src/
  app/
    (auth)/login/page.tsx
    (app)/layout.tsx                 shell: sidebar + top bar
    (app)/page.tsx                   all ads
    (app)/collections/[id]/page.tsx
    (app)/ads/[id]/page.tsx          review page (server loads initial data)
    api/uploads/presign/route.ts
    api/uploads/complete/route.ts
    api/videos/[versionId]/url/route.ts
    api/ads/[id]/route.ts            DELETE
  components/
    ui/                              shadcn
    shell/ library/ upload/ review/ export/
  lib/
    supabase/{browser,server,middleware}.ts
    r2.ts                            S3 client, presign helpers (server only)
    timecode.ts  export.ts           pure functions, unit tested
    comments-reducer.ts              pure, unit tested
    captureFrame.ts  videoMeta.ts
  middleware.ts (or proxy.ts, whichever the installed Next version uses)
supabase/migrations/0001_init.sql
scripts/  check-env.mjs  r2-cors.json  seed and cleanup helpers  make-fixture.sh
tests/    unit/ e2e/ fixtures/
docs/
```

## Data model
Defined in `supabase/migrations/0001_init.sql`: `profiles`, `collections`, `ads`, `versions`, `comments`, plus the `frames` bucket. Key points:
- `ads.collection_id` is nullable, `on delete set null`.
- `versions` has `number` (unique per ad), `video_key` (R2 object key), `thumb_path`, `duration_sec`, `size_bytes`, `content_type`, `ready_at`. Lists show only `ready_at is not null`.
- `comments.parent_id` is one level. `timestamp_sec` is required for top-level comments. `frame_path` is nullable.
- `comments` has replica identity full so realtime deletes carry the old row.

## Auth
- Email and password. `middleware` refreshes the session and redirects unauthenticated requests to `/login`. Use `supabase.auth.getUser()` (not `getSession()`) for authorisation checks on the server.
- API routes build a Supabase server client from request cookies and call `getUser()`; no user means 401.
- Service-role key: only in scripts. It is never imported by anything under `src/`.

## API routes
All require a signed-in user. All validate with zod and return JSON errors `{ error: string }`.

| Route | Does |
|---|---|
| `POST /api/uploads/presign` | Body: `{ mode: 'new' \| 'version', adId?, title?, collectionId?, status?, filename, contentType, size }`. Rejects size over `MAX_UPLOAD_MB` and content types other than mp4, webm, quicktime. For `new`, inserts the ad. Computes the next version number (`max(number)+1`, retry once on unique violation). Inserts the version with `ready_at = null`. Object key: `videos/{adId}/{versionId}.{ext}` (server-generated, never from user input). Returns `{ adId, versionId, uploadUrl, headers }`. Presigned PUT valid 15 minutes. |
| `POST /api/uploads/complete` | Body: `{ versionId, durationSec, thumbPath? }`. Verifies the version belongs to a pending upload by the caller, does a `HeadObject` to confirm the object exists and its size, then sets `ready_at`, `size_bytes`, `duration_sec`, `thumb_path`. |
| `GET /api/videos/[versionId]/url` | Reads the version through the user's RLS-scoped client (this is the access check), returns a presigned GET valid 1 hour. |
| `DELETE /api/ads/[id]` | Reads the ad's version keys, deletes R2 objects (`DeleteObjects`) and frame and thumbnail files in Supabase Storage, then deletes the ad (cascades). Deletes pending uploads older than 1 hour for the same user opportunistically on presign. |

Everything else (collections CRUD, status, rename, move, comments) goes directly from the browser to Supabase under RLS.

## R2 client gotchas (verify, don't assume)
- Endpoint `https://{R2_ACCOUNT_ID}.r2.cloudflarestorage.com`, region `auto`.
- Recent AWS SDK versions add checksum headers that R2 can reject on presigned PUTs. Set `requestChecksumCalculation: 'WHEN_REQUIRED'` and `responseChecksumValidation: 'WHEN_REQUIRED'` on the S3 client.
- If you sign `ContentType`, the browser must send exactly the same `Content-Type` header on the PUT. Return the headers to send in the presign response and use them.
- Browser PUT needs CORS on the bucket. `scripts/r2-cors.json` allows origins `http://localhost:3000` (plus the production origin once known), methods GET, PUT, HEAD, allowed headers `content-type` and `range`, expose headers `ETag`, `Content-Length`, `Content-Range`, `Accept-Ranges`, max age 3600.
- `<video crossOrigin="anonymous">` plus those CORS headers on GET is what makes canvas frame capture work. If capture throws `SecurityError`, CORS is wrong.
- Use `XMLHttpRequest` for the PUT so you get upload progress events.

## Supabase client notes
- Browser client is a singleton. Realtime channel per review page: `postgres_changes` on `comments` filtered by `version_id=eq.{id}`. DELETE events can't be filtered by column, so handle them by id and ignore unknown ids.
- Signed URLs for frames and thumbnails: `storage.from('frames').createSignedUrls(paths, 3600)` in a batch; cache by path.
- Frame path: `frames/{versionId}/{commentId}.jpg`. Thumbnail path: `thumbs/{versionId}.jpg`. (Both live in the `frames` bucket.)

## Security checklist (a test verifies each)
- RLS enabled on every table; anon can read nothing.
- Presign, complete, url and delete routes return 401 without a session.
- Content type and size are checked on the server, not only the client.
- Object keys are generated on the server.
- `grep` of `.next/static` finds none of: the service-role key value, `R2_SECRET_ACCESS_KEY` value, `R2_ACCESS_KEY_ID` value.
- Security headers via `next.config`: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`.
