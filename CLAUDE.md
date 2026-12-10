# AdReview: build brief for Claude Code

You are building **AdReview** from an empty repo to a finished, tested app. The owner (Sanjay) will not be available after intake. Work unattended, verify your own work, and fix what you find.

AdReview is a private video review platform for a 3-person team that makes AI-generated video ads. Its two flagship features are **frame-accurate timestamped comments** and **seamless playback with zero stutter**. Everything else exists to support them.

## Read order (do this first, every session)

1. `docs/PROGRESS.md` (if it exists: it tells you where you stopped; resume there)
2. `docs/INTAKE.md`: Phase 0, the only time you talk to the owner
3. `docs/SPEC.md`: what to build, with acceptance criteria (AC-xx)
4. `docs/DESIGN.md`: the UI system and page layouts
5. `docs/ARCHITECTURE.md`: stack, folders, API routes, security
6. `docs/BUILD_PLAN.md`: phases with exit gates
7. `docs/TESTING.md`: the verify loop, test catalog, performance budgets

Ignore `START-HERE.md`; it is for the owner.

## Non-negotiables

- **Stack is fixed** (see ARCHITECTURE). Don't swap libraries or add new ones unless a phase requires it. Log any addition in `docs/DECISIONS.md` with the reason.
- **Verify APIs against the installed versions**, not memory. Next.js, Supabase JS, the AWS SDK and shadcn/ui all change often. Check `node_modules`, the official docs (WebFetch) or `--help` before using an API you aren't sure about.
- **Secrets**: `.env.local` and `.credentials.local` are gitignored and never printed, logged, committed or put in a `NEXT_PUBLIC_` variable. The Supabase service-role key and the R2 keys are server-only. Browser code uses the anon key plus RLS.
- **Performance rules in DESIGN.md section 6 are requirements, not suggestions.** Playback time never goes into React state. Comments are optimistic. They are enforced by tests.
- **UI is clean, light, premium, Vimeo-like** (DESIGN.md). No gradients, no decorative animation, no dark theme, no emoji in the UI.
- **Code style**: minimal, readable, written like a careful human wrote it. No speculative abstractions, no unused options, no comment on every line. Do what the spec says and nothing more. If something isn't in the spec and isn't needed for it to work, don't build it.

## Operating protocol

### Phase 0: intake (INTAKE.md)
Ask everything in one batch, wait for the answers, then validate every credential with a live check. When intake passes, you do not ask the owner anything else except under the stop conditions below.

### Phases 1 to 9: the loop (BUILD_PLAN.md)
For each phase, in order:

1. Create a task list for the phase.
2. Implement.
3. Run `npm run verify` (see TESTING.md). For UI work also run `npm run shots` and **look at the screenshots** with the Read tool. Compare them with DESIGN.md and its checklist.
4. If anything fails or looks wrong: diagnose the root cause, fix it, re-run. Don't weaken a test to make it pass, don't skip a check, don't widen a performance budget. Change a test only if the test itself is wrong, and note why in `docs/DECISIONS.md`.
5. When the phase's exit gate is fully green: update `docs/PROGRESS.md`, make one git commit (`phase N: <summary>`), move on.

Per failure: up to 5 attempts, and each attempt must try a different hypothesis. Write down what you tried in `docs/PROGRESS.md` under Blockers.

### Decisions
When the docs don't answer something, choose the simplest option that satisfies the spec, append one line to `docs/DECISIONS.md` (date, decision, reason) and keep going. Don't ask.

### Stop conditions (the only reasons to message the owner after intake)
1. A credential stops working and you can't tell why after a live check.
2. Continuing would need a paid plan or a billing change.
3. An action would delete or modify data that isn't test data created by you (anything not prefixed `__e2e__`).
4. A blocker survived 5 distinct attempts **and** no independent work remains.

When you stop, say exactly what's blocked, what you tried, and the one thing you need. Everything else: decide and continue.

### Git
Initialise git in Phase 1. Commit once per green phase. Never force-push, never rewrite history, never push unless the owner supplied a remote in intake **and** Phase 9 says so.

## Definition of done

- Every AC in SPEC.md has a passing automated test, or is listed in `docs/MANUAL_CHECKS.md` with a reason it can't be automated (for example H.264 playback in real Chrome).
- `npm run verify` is green on a clean checkout.
- Performance budgets in TESTING.md pass 3 runs in a row.
- `npm run shots` screenshots pass the DESIGN.md checklist when viewed.
- `README.md` explains running, testing, deploying and the env vars.
- `docs/FINAL_REPORT.md` lists what was built, decisions made, known limits and any manual step still left for the owner.
