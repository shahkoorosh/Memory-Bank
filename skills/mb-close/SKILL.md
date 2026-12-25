---
name: mb-close
description: >-
  Use this skill when reviewing and closing a task, verifying Executor report-backs,
  recording a Git Checkpoint commit, syncing Memory Bank rollups, logging feedback,
  or archiving a completed phase.
---

# Close & Verify Task (`mb-close`)

Verify work strictly, run Senior Engineering Code Review, enforce the blocker and Git Checkpoint gates, sync `tasks/_index.md`, and emit an ASD-STE100 summary.

## Steps

1. **Senior Engineering Code Review:**
   - Inspect actual modified files and `git diff` (never trust a self-report alone).
   - Identify errors, inconsistent logic, missing edge cases, security risks, and inefficiencies.
   - Rank findings strictly from **most critical to least critical**.
   - If any critical or major finding exists, fix it (or re-dispatch the same task if acting as Conductor) before proceeding.

2. **Run Task Verification:**
   - Execute the exact `Verification` command from the task file (or the project test/build command for non-task `S`/`M` work).
   - Confirm the output matches expected results.

3. **Run Blocker & Dependency Check (if in a Memory Bank repo):**
   ```bash
   node ~/.gemini/config/plugins/memory-bank/scripts/mb.mjs check "<workspaceDir>" --task <TASK-ID>
   ```
   - Never mark a task `Done` while `ISSUES.md` has an open `blocker` assigned to `<TASK-ID>`.
   - Resolve or ask the user to reassign any blocker first.

4. **Create Git Checkpoint:**
   - If `.git` exists, commit only the scoped files for this task:
     ```bash
     git commit -m "[<TASK-ID>] <imperative summary>"
     ```
   - Record the short commit SHA in the task file's `- **Git Checkpoint:**` line.
   - If no `.git` exists, set `- **Git Checkpoint:** non-git`.

5. **Update Task & Memory Bank State:**
   - In the task file: set `- **Status:** Done`, check completed `Acceptance Criteria`, update `Files Touched`, and append a dated `Session Log` line.
   - Update `memory-bank/activeContext.md` (max 40 lines) for a cold start.
   - If a nontrivial architectural choice or deviation occurred, append an ADR row (`DL-NNN`) to `memory-bank/decisionLog.md`.
   - If the session produced durable corrections, preferences, or retrospective lessons, append concise one-line rows to `memory-bank/feedback.md`. If `feedback.md` exceeds 40 rows, consolidate duplicates and move originals to `memory-bank/tasks/archive/feedback-archive.md`.
   - Sync rollups and verify clean state:
     ```bash
     node ~/.gemini/config/plugins/memory-bank/scripts/mb.mjs sync "<workspaceDir>"
     node ~/.gemini/config/plugins/memory-bank/scripts/mb.mjs check "<workspaceDir>"
     ```

6. **Archive Completed Phase (if all tasks in the phase are `Done` or `Cancelled`):**
   ```bash
   node ~/.gemini/config/plugins/memory-bank/scripts/mb.mjs archive "<workspaceDir>" <PHASE>
   ```

7. **Emit ASD-STE100 Task Completion Summary:**
   Use active voice, max 20–25 words/sentence, plain direct verbs, and these exact headings:
   - **What changed**
   - **How it was verified** (include Senior Code Review outcome and Commit SHA)
   - **What is next** (include phase `X/Y` count when in a Memory Bank repo)

8. **Conductor Continuation:**
   - If another `Ready` task exists in the approved plan and no user decision or blocker stops it, dispatch the next `Ready` task immediately.
