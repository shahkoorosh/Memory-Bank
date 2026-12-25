# {{PROJECT_NAME}} — Project Guide

> Keep this file concise (under 120 lines). Do NOT copy the global Memory Bank rule engine here.

## Project Identity
- **Purpose:** {{One sentence describing what this project does and who uses it.}}
- **Stack:** {{Primary languages, frameworks, runtime, database.}}
- **Entrypoints:** {{Main app entry, server entry, CLI entry.}}

## Commands

| Action | Command |
|---|---|
| Dev | `{{dev command}}` |
| Build | `{{build command}}` |
| Test | `{{test command}}` |
| Lint | `{{lint command}}` |
| Typecheck | `{{typecheck command}}` |

## Architecture Map
- `{{src/}}` — {{Main source directory and responsibilities}}
- `{{tests/}}` — {{Test directory and conventions}}
- `memory-bank/` — Project memory, tasks, decisions, feedback, ideas, and out-of-scope issues.

## Hard Conventions & Gotchas
- {{Promoted durable rules from `memory-bank/feedback.md` and `memory-bank/decisionLog.md`.}}
- {{Avoid repeating known pitfalls here.}}

## Git-Checkpoint Protocol
- When a task passes verification and Senior Code Review, create one scoped commit.
- Commit message format: `[<TASK-ID>] <imperative summary>`
- Record the short commit SHA (7–40 hex chars) in the task file's `Git Checkpoint:` field.
- If this workspace has no `.git` directory, record `non-git` in `Git Checkpoint:`.
- Do not mix unrelated changes or out-of-scope fixes into a task checkpoint commit.

## Memory Bank Map
- `memory-bank/project.md` — Scope, goals, users, non-goals (read on demand).
- `memory-bank/architecture.md` — Stack, patterns, boundaries (split into folder if >250 lines).
- `memory-bank/activeContext.md` — Cold-start pointer (max 40 lines).
- `memory-bank/tasks/_index.md` — Single source of truth for task status and auto-computed rollups.
- `memory-bank/tasks/{phase}/{id}-{slug}.md` — Executable task handoff packets.
- `memory-bank/decisionLog.md` — Append-only ADRs (`DL-001+`, read on demand).
- `memory-bank/feedback.md` — Agent corrections and preferences (always read, max 40 rows).
- `memory-bank/ideas.md` — Verbatim user backlog (`I-001+`, read on demand).
- `memory-bank/ISSUES.md` — Out-of-scope bug/gap quarantine (`ISSUE-001+`, checked at start & close).
- CLI: `node ~/.gemini/config/plugins/memory-bank/scripts/mb.mjs <init|migrate|check|sync|add-idea|add-issue|archive>`
