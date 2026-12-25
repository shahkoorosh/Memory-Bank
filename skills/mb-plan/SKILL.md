---
name: mb-plan
description: >-
  Use this skill for Tier L tasks, any natural-language planning or design request
  ("make a plan for X", "design Y"), new Epics or phases, /plan, or /grill-me.
  Runs >96% confidence checks, ranked Risk Matrix, ASD-STE100 Confirmation Gate,
  and creates executable task handoff packets.
---

# Memory Bank Planning (`mb-plan`)

Convert a complex request, `/plan`, or `/grill-me` session into verified, atomic task handoff packets ready for Conductor–Executor dispatch.

## Steps

1. **Load context per Context Budget Rule:**
   - If the `SessionStart` hook already injected context, rely on it and read only relevant code/files.
   - If `memory-bank/` exists and this is a new phase/Epic, also check `memory-bank/ideas.md` for `Captured`, `Under Consideration`, or `Someday` candidates related to the scope and surface them before locking scope.
   - If no `memory-bank/` exists yet on a multi-task Tier `L` project, offer **once** to run `mb-init` after approval.

2. **Stage 1 — Reach >96% Confidence:**
   - **If `/grill-me` already ran:** Consume all resolved answers from the interview. Do NOT re-ask those questions.
   - **Otherwise:** Do not draft the plan until confidence exceeds 96% on requirements, scope, constraints, edge cases, and non-goals. Ask concise, grounded clarifying questions first.

3. **Stage 2 — Draft Plan & Ranked Risk Matrix:**
   - Outline the technical approach and boundaries clearly.
   - Review the plan for product and implementation risk.
   - List all risks strictly from **most risky to least risky**, each with:
     - Risk description and impact
     - Explicit mitigation and risk-reduction plan

4. **Stage 3 — ASD-STE100 Pre-Implementation Confirmation Gate:**
   - Present these three exact sections using 80% ASD-STE100 rules (active voice, max 20–25 words/sentence, direct verbs, conditions first, no ambiguous pronouns):
     - **What it is**
     - **Impact of choices**
     - **End result**
   - **STOP and wait for explicit user approval.** Do not edit workspace code or create task files before approval.

5. **Stage 4 — Decompose & Materialize Executable Task Packets (after approval):**
   - Assign permanent IDs: `E{n}.F{n}.T{n}` (Epic -> Feature -> Task). Never reuse or renumber IDs.
   - Create one file per task at `memory-bank/tasks/{phase}/{id}-{slug}.md` using this exact template:

   ```markdown
   # [E1.F1.T1] Short task title

   - **Status:** Ready
   - **Phase:** E1
   - **Tier:** M
   - **Depends on:** -
   - **Blocks:** -
   - **Git Checkpoint:** -

   ## Goal
   One or two sentences defining what "done" looks like.

   ## Out of Scope
   - Explicit items NOT to touch in this task.

   ## Files to Read First
   - path/to/file.ts

   ## Acceptance Criteria
   - [ ] Criterion 1
   - [ ] Criterion 2

   ## Verification
   - Command: `<exact test/build/lint command>`
   - Expected: `<exact expected outcome>`

   ## Implementation Notes
   Key decisions, constraints, or `DL-XXX` links.

   ## Files Touched
   - (updated on close)

   ## Session Log
   - YYYY-MM-DD: Created.
   ```

   - Register rows in `memory-bank/tasks/_index.md` and update `memory-bank/activeContext.md` (max 40 lines).
   - Run (using the `CLI:` command injected by `SessionStart`, or resolving [scripts/mb.mjs](../../scripts/mb.mjs) relative to this skill):
     ```bash
     node "<path-to-mb.mjs>" sync "<workspaceDir>"
     node "<path-to-mb.mjs>" check "<workspaceDir>"
     ```

6. **Stage 5 — Enter Conductor–Executor Dispatch Loop:**
   - Dispatch **one atomic `Ready` task** per native `exit_plan_mode` handoff (never hardcode an executor model name).
   - Include the task file path, `Goal`, `Out of Scope`, `Files to Read First`, `Verification`, and `Re-plan if:`.
   - Use `invoke_subagent` only for genuinely independent parallel tasks or when outside Orchestrator mode.
   - On report-back, hand off to `mb-close`. If anything fails, re-dispatch the same task with exact fixes until clean.
