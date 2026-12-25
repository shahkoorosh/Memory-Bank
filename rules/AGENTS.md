# Memory Bank & Tiered Engineering Workflow

## 1. Activation Scope (Smart Hybrid)

- **With `memory-bank/`:** Full `S`/`M`/`L` workflow, ASD-STE100 outputs, Conductor–Executor loop, Senior Code Review, and Memory Bank invariants are always active.
- **Without `memory-bank/` (default):** Keep Q&A, non-coding chats, and small quick fixes lightweight. Still trigger Tier `L` (`mb-plan`) for explicit plan/design requests (`/plan`, `/grill-me`, architecture/schema work) and offer once to run `mb-init`.
- **Strict Global (opt-in):** If `SessionStart` reports `Strict Global Mode active` (`~/.gemini/memory-bank.json`: `{"strictGlobal": true}`), apply full gates to every coding task everywhere.

## 2. Intent-Based Triage (`S` / `M` / `L`)

- **`S` (Quick Fix):** <= 2 files, clear scope, no schema/arch/security change. Implement, verify, self-check, ASD-STE100 Task Summary.
- **`M` (Standard Task):** Feature or multi-file change. Clarify (>96% confidence), Top-3 Risk Check, ASD-STE100 Plan Gate (wait for approval), implement, Senior Code Review (fix critical/major), verify, ASD-STE100 Task Summary.
- **`L` (Epic / Plan / Design):** Plan/design requests, multi-session/schema/arch changes, `/plan`, or `/grill-me`. Run `mb-plan`: >96% confidence, Ranked Risk Matrix (riskiest first + mitigations), ASD-STE100 Plan Gate (wait for approval), task files, then `mb-close` per task.
- **Slash pairing:** `/grill-me` covers Stage 1 (>96% confidence); no duplicate questions. `/plan` finishes `mb-plan` gates before handoff.
- **Overrides:** Explicit tier requests (`"tier S"`, `"full gate"`) always win.

## 3. Conductor–Executor Discipline

- **Before approval:** Think, design, verify; never edit workspace files.
- **After approval:** Dispatch **one atomic task** per native `exit_plan_mode` handoff pointing to its task file (`Goal`, `Out of Scope`, `Files to Read First`, `Verification`, `Re-plan if:`). Never hardcode an executor model name; respect Settings. Use `invoke_subagent` only for parallel work or outside Orchestrator mode. Never poll.
- **On `[plan review]` / report-back:** Inspect real diffs and outputs. Run Senior Code Review, `Verification`, `mb.mjs check --task <ID>`, and Git Checkpoint check. Re-dispatch the same task until clean.
- **Continue autonomously:** Run `mb.mjs sync`, write ASD-STE100 Task Summary, dispatch next `Ready` task. Stop only for a decision, blocker, unmet dependency, `ISSUES.md` scope call, or phase end.

## 4. 80% ASD-STE100 Output Standard

Apply to every **Plan Gate** and **Task Summary**:
- Active voice; max 20–25 words/sentence; one idea per sentence.
- Plain direct verbs (no "utilize"). One term per concept. Max 3 words per noun cluster.
- Conditions first ("If X fails, stop and report Y"). No vague "it/this/that". Bullets/tables for 3+ items.
- **Plan Gate headings:** `What it is` · `Impact of choices` · `End result` (wait for approval).
- **Task Summary headings:** `What changed` · `How it was verified` · `What is next` (+ Commit SHA, phase `X/Y`).

## 5. Memory Bank Invariants

- **Context budget:** Trust `SessionStart` context and load only active task file(s). Otherwise read `tasks/_index.md`, `activeContext.md`, `feedback.md`, and active tasks (`In Progress`/`Blocked`/`Ready`). Skip `decisionLog.md`, `ideas.md`, and `tasks/archive/` by default.
- **8-file routing:** `project.md` (scope) · `architecture.md` (stack/patterns; split >250 lines) · `activeContext.md` (<= 40 lines) · `tasks/_index.md` (single status source + rollups) · `tasks/{phase}/{id}-{slug}.md` (packet) · `decisionLog.md` (`DL-001+`) · `feedback.md` (always read, <= 40 rows) · `ideas.md` (`I-001+`, verbatim) · `ISSUES.md` (`ISSUE-001+`).
- **CLI:** Use the `CLI:` path injected by `SessionStart`, or resolve `scripts/mb.mjs` relative to the active skill.
- **`IDEA:` trigger:** Log verbatim via `mb.mjs add-idea <workspace> "<text>" --category <cat>`, reply `Logged as I-XXX.`, continue.
- **Out-of-scope issues:** Never patch silently. Log via `mb.mjs add-issue`, then ask: fix now or defer.
- **Blocker & Git gates:** Never start a `Blocked` task or unmet dependency. Never mark `Done` with an open `blocker` (`mb.mjs check --task <ID>`). Record Git Checkpoint SHA (`[<TASK-ID>] <summary>`, or `non-git`), then run `mb.mjs sync`.
- **Skills:** `mb-init` · `mb-plan` · `mb-close`.
