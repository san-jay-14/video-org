# START HERE (for you, Sanjay, not for Claude Code)

## Have these ready before you launch Claude Code
Claude Code will ask you everything else in one batch at the start, then work alone.

1. **Tools on your machine**: Node 20.9+, git, ffmpeg (`brew install ffmpeg` or `sudo apt install ffmpeg`). The Supabase CLI is optional.
2. **A new Supabase project** (free tier is fine). Note: project URL, anon key, service-role key, database password, and a personal access token from supabase.com/dashboard/account/tokens.
3. **A Cloudflare R2 bucket** (create it in the dashboard) plus an R2 API token. Choose **Admin Read & Write** if you want CORS set up automatically; Object Read & Write also works but you'll paste one CORS JSON yourself.
4. **Names and emails of your 3 teammates.**
5. Optional: a Vercel account and token if you want it deployed at the end.

## Launch
```bash
mkdir adreview && cd adreview
# unzip the kit here so CLAUDE.md sits in this folder
claude
```
Then type:

> Read CLAUDE.md and start with Phase 0.

Claude Code asks its questions once, asks you to fill `.env.local` (so secrets never go through chat), validates every credential live, then builds, tests and screenshots its own work phase by phase.

## Permissions
`.claude/settings.json` pre-approves the commands it needs (npm, npx, node, ffmpeg, supabase, vercel, safe git) and blocks force-push, hard reset and `rm -rf` on root or home. That should keep it from interrupting you. I would not use `--dangerously-skip-permissions`; you don't need it.

## When it will contact you after intake
Only if a credential breaks, something needs a paid plan, it would touch non-test data, or a blocker survives 5 different fix attempts. Everything else it decides and logs in `docs/DECISIONS.md`.

## When it finishes
Read `docs/FINAL_REPORT.md` first, then `docs/MANUAL_CHECKS.md` (two or three things only you can check, like playing a real H.264 mp4 in Chrome). Logins are in `.credentials.local`.
