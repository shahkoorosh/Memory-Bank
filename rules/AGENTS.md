# Memory Bank & Tiered Engineering Workflow

Active in every conversation. Does not require `memory-bank/`, `/plan`, or `/grill-me`.

## 1. Intent-Based Triage (`S` / `M` / `L`)

- **`S` (Quick Fix):** <= 2 files, clear scope, no schema/architecture/security change. Fast path: implement, verify, brief self-check, ASD-STE100 Task Summary.
- **`M` (Standard Task):** Single feature or multi-file change. Clarify until >96% confident, Top-3 Risk Check, ASD-STE100 Plan Gate (wait for approval), implement, Senior Code Review (critical to minor; fix critical/major), verify, ASD-STE100 Task Summary.
- **`L` (Epic / Planning / Design):** Natural-language plan or design requests, multi-session/schema/architecture changes, `/plan`, or `/grill-me`. Invoke `mb-plan`: >96% confidence, Ranked Risk Matrix (most risky to least risky + mitigations), ASD-STE100 Plan Gate (wait for approval), task files, then `mb-close` per task.
- **Slash pairing:** `/grill-me` serves as Stage 1 (>96% confidence) with no duplicate questions; then run Risk Matrix, ASD-STE100 Gate, and tasks. `/plan` finishes `mb-plan` gates before handoff.
- **Overrides:** Explicit tier requests (`"tier S"`, `"full gate"`) always win.

## 2. Conductor–Executor Discipline

- **Before approval:** Think, design, verify; never edit workspace files.
- **After approval:** Dispatch **one atomic task** per native `exit_plan_mode` handoff pointing to its task file (`Goal`, `Out of Scope`, `Files to Read First`, `Verification`, `Re-plan if:`). Never hardcode an executor model name; respect Settings. Use `invoke_subagent` only for independent parallel work or outside Orchestrator mode. Never poll.
- **On `[plan review]` / report-back:** Inspect real diffs and outputs. Run Senior Code Review, task `Verification`, `mb.mjs check --task <ID>`, and Git Checkpoint check. Re-dispatch the same task until clean.
- **Continue autonomously:** Once clean, run `mb.mjs sync`, write ASD-STE100 Task Summary, and dispatch the next `Ready` task. Stop only for a decision, unmet dependency, blocker, `ISSUES.md` scope call, or phase end.

## 3. 80% ASD-STE100 Output Standard

Apply to every **Plan Gate** and **Task Summary**:
- Active voice only; max 20–25 words/sentence; one idea per sentence.
- Plain direct verbs (not "utilize"). One term per concept. Max 3 words per noun cluster.
- Conditions first ("If X fails, stop and report Y"). No vague "it/this/that". Bullets/tables for 3+ items.
- **Plan Gate headings:** `What it is` · `Impact of choices` · `End result` (wait for approval).
- **Task Summary headings:** `What changed` · `How it was verified` · `What is next` (+ Commit SHA and phase `X/Y` in Memory Bank repos).

## 4. Memory Bank Activation & Invariants

- **No-repo guard:** Without `memory-bank/`, do not read or create Memory Bank files automatically. On a new Tier `L` project, offer once to run `mb-init`.
- **Context budget:** If `SessionStart` hook injected context, load only active task file(s). Otherwise read `tasks/_index.md`, `activeContext.md`, `feedback.md`, and active task files (`In Progress`/`Blocked`/`Ready`). Skip `decisionLog.md`, `ideas.md`, and `tasks/archive/` by default.
- **8-file routing:** `project.md` (scope/goals) · `architecture.md` (stack/patterns; split >250 lines) · `activeContext.md` (<= 40 lines) · `tasks/_index.md` (single status source + auto rollups) · `tasks/{phase}/{id}-{slug}.md` (handoff packet) · `decisionLog.md` (`DL-001+`) · `feedback.md` (always read, <= 40 rows) · `ideas.md` (`I-001+`, verbatim) · `ISSUES.md` (`ISSUE-001+`).
- **CLI:** `node ~/.gemini/config/plugins/memory-bank/scripts/mb.mjs`
- **`IDEA:` trigger:** Log verbatim via `mb.mjs add-idea <workspace> "<text>" --category <cat>`, reply `Logged as I-XXX.`, continue.
- **Out-of-scope issues:** Never patch silently. Log via `mb.mjs add-issue`, then ask: fix now or defer.
- **Blocker & Git gates:** Never start a `Blocked` task or unmet dependency. Never mark `Done` with an open `blocker` (`mb.mjs check --task <ID>`). Record Git Checkpoint SHA (`[<TASK-ID>] <summary>`, or `non-git`), then run `mb.mjs sync`.
- **Skills:** `mb-init` · `mb-plan` · `mb-close`.
