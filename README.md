<p align="center">
  <img src="assets/logo.png" width="120" alt="Memory Bank Logo" />
</p>

<h1 align="center">Memory Bank for Antigravity</h1>

<p align="center">
  Persistent project memory, tiered <code>S</code>/<code>M</code>/<code>L</code> planning and review gates, 80% ASD-STE100 outputs, Conductor–Executor orchestration discipline, and deterministic session-start automation — packaged as one lightweight Antigravity plugin.
</p>

<p align="center">
  <a href="https://github.com/shahkoorosh/Memory-Bank/actions/workflows/ci.yml"><img src="https://github.com/shahkoorosh/Memory-Bank/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <img src="https://img.shields.io/badge/Antigravity-Plugin-111111?style=flat-square" alt="Antigravity Plugin" />
  <img src="https://img.shields.io/badge/version-2.2.0-FFC799?style=flat-square&labelColor=1a1b1d" alt="Version 2.2.0" />
  <img src="https://img.shields.io/badge/Node.js-18%2B%20(zero%20deps)-339933?style=flat-square" alt="Node.js 18+ zero dependencies" />
  <img src="https://img.shields.io/badge/license-MIT-blue?style=flat-square" alt="MIT License" />
</p>

---

## Why Memory Bank?

Prompt-only Memory Banks break down on real projects: giant rule files get truncated, counts drift across duplicate files, and every small bug fix pays the same planning tax as a full architecture rewrite.

| Challenge | Prompt-Only Memory Banks | Memory Bank Plugin |
|---|---|---|
| **Context budget** | 25 KB+ monolithic rule (hits 24 KB truncation cliff) | **~4.2 KB always-on kernel** + on-demand skills |
| **File overlap** | Duplicate status tracking across multiple docs | **8 zero-overlap files** + auto-computed `_index.md` rollups |
| **Enforcement** | 100% LLM obedience | **Deterministic `SessionStart` hook + Node.js CLI validator** |
| **Activation scope** | Noisy in every unrelated chat | **Smart Hybrid** (quiet on Q&A, full inside `memory-bank/`) |
| **Planning & review** | Fights `/plan`, `/grill-me`, and Orchestrator mode | **Pairs natively** with `/plan`, `/grill-me`, and Conductor–Executor loops |
| **Output clarity** | Free-form walls of text | **80% ASD-STE100** structured Plan Gates and Task Summaries |

---

## Installation

Clone directly into your global Antigravity plugins directory. The plugin enables automatically with no extra configuration or credentials required.

### macOS / Linux
```bash
git clone https://github.com/shahkoorosh/Memory-Bank.git ~/.gemini/config/plugins/memory-bank
```

### Windows (PowerShell)
```powershell
git clone https://github.com/shahkoorosh/Memory-Bank.git "$HOME\.gemini\config\plugins\memory-bank"
```

After cloning, manage or toggle the plugin anytime from **Customizations → Plugins → Memory Bank** in Antigravity.

### Requirements
- **Antigravity** (with plugin & hook support)
- **Node.js 18+** (uses only built-in `node:fs`, `node:os`, `node:path`, `node:child_process`, `node:url`)
- **Git** (optional — falls back cleanly to `non-git` checkpoints when a workspace has no `.git`)

---

## Activation Scope (Smart Hybrid)

By default, Memory Bank stays respectful of your everyday conversations:

| Context | Behavior |
|---|---|
| **Inside a `memory-bank/` workspace** | Full `S`/`M`/`L` workflow, ASD-STE100 outputs, Conductor–Executor loop, Senior Code Review, and Memory Bank invariants are always active. |
| **Outside a `memory-bank/` workspace (default)** | Casual Q&A, explanations, non-coding chats, and small quick fixes stay lightweight. Explicit planning/design requests (*"make a plan for X"*, *"design Y"*, `/plan`, `/grill-me`) still trigger the full planning and review gates and offer once to run `mb-init`. |
| **Strict Global Mode (opt-in)** | Want full gates on *every* coding task in *every* workspace? Create `~/.gemini/memory-bank.json` with `{"strictGlobal": true}`. |

---

## Quick Start

### 1. Initialize a project
Ask Antigravity:
> *"Initialize Memory Bank for this project"*

Or run `scripts/mb.mjs` directly (the `SessionStart` hook also injects the exact resolved `CLI:` path automatically regardless of where the plugin is installed):
```bash
node ~/.gemini/config/plugins/memory-bank/scripts/mb.mjs init /path/to/project --name "My App"
```

This creates a lean project `AGENTS.md` (max 120 lines) plus the consolidated 8-file `memory-bank/` folder.

### 2. Plan, execute, and close tasks
- **Automatic planning:** Any natural-language planning request (*"make a plan for X"*, *"design Y"*) triggers `mb-plan` — even if you forget `/plan` or `/grill-me`.
- **With `/grill-me`:** The interview runs as Stage 1 (>96% confidence) with no duplicate questions, then flows directly into the Ranked Risk Matrix, ASD-STE100 Plan Gate, and task decomposition.
- **With `/plan`:** `mb-plan` finishes all gates before handoff and writes executable task handoff packets into `memory-bank/tasks/`.
- **Capture ideas anytime:** Prefix any thought with `IDEA:` — the agent logs it verbatim to `memory-bank/ideas.md` with a permanent sequential ID (`I-001+`) and continues without derailing the turn.
- **Close tasks cleanly:** `mb-close` runs Senior Code Review, verifies commands, enforces the `ISSUES.md` blocker gate, records the Git Checkpoint SHA, syncs rollups, and outputs an ASD-STE100 Task Summary.

---

## See It in Action

### 1. Automatic `SessionStart` Injection
```text
[Memory Bank Context — My App]
CLI: node "/path/to/plugins/memory-bank/scripts/mb.mjs"

## Phase Summary
| Phase | Done | In Progress | Blocked | Ready | Other | Total | State  |
|-------|-----:|------------:|--------:|------:|------:|------:|--------|
| E1    |    2 |           1 |       0 |     1 |     0 |     4 | Active |

## Active Tasks
- [E1.F1.T3] Session token refresh (In Progress) — tasks/E1/E1.F1.T3-token-refresh.md

## Open Issues / Blockers
- [ISSUE-002] (blocker) belongs to E1.F1.T3: Handle expired refresh cookie

## Git Drift
status:
M src/auth/session.ts
recent commits:
a1b2c3d [E1.F1.T2] Add login route
```

### 2. Auto-Computed `tasks/_index.md`
`mb.mjs sync` updates the summary block automatically between `<!-- mb:summary:start -->` and `<!-- mb:summary:end -->` markers. Rendered preview:

| Phase | Done | In Progress | Blocked | Ready | Other | Total | State |
|---|---:|---:|---:|---:|---:|---:|---|
| E1 | 2 | 1 | 0 | 1 | 0 | 4 | Active |

| ID | Title | Phase | Status | Depends On | File |
|---|---|---|---|---|---|
| E1.F1.T1 | Auth schema | E1 | Done | - | `tasks/E1/E1.F1.T1-schema.md` |
| E1.F1.T2 | Login route | E1 | Done | E1.F1.T1 | `tasks/E1/E1.F1.T2-login.md` |
| E1.F1.T3 | Session token refresh | E1 | In Progress | E1.F1.T2 | `tasks/E1/E1.F1.T3-token-refresh.md` |

### 3. 80% ASD-STE100 Task Summary
> **What changed**
> We added refresh-token rotation in `src/auth/session.ts`. Commit: `d4e5f6a`.
>
> **How it was verified**
> - `npm test -- session` passed (12/12 tests).
> - Senior Code Review found 0 critical issues and 1 minor edge case (fixed).
> - `mb.mjs check --task E1.F1.T3` passed with 0 blockers.
>
> **What is next**
> - Phase `E1` progress: `3/4` tasks done.
> - Dispatch next `Ready` task: `E1.F2.T1` (route guards).

---

## Workflow Architecture

### Intent-Based Triage (`S` / `M` / `L`)

| Tier | Scope | Workflow |
|---|---|---|
| **`S` (Quick Fix)** | ≤ 2 files, clear scope, no schema/architecture/security change | Implement → verify → brief self-check → ASD-STE100 Task Summary |
| **`M` (Standard Task)** | Single feature or multi-file change | Clarify (>96% confidence) → Top-3 Risk Check → ASD-STE100 Plan Gate (wait for approval) → implement → Senior Code Review → verify → ASD-STE100 Task Summary |
| **`L` (Epic / Plan / Design)** | Any planning/design request, multi-session/schema/architecture change, `/plan`, or `/grill-me` | `mb-plan`: >96% confidence → Ranked Risk Matrix (most risky → least risky + mitigations) → ASD-STE100 Plan Gate (wait for approval) → task files → `mb-close` per task |

Explicit user overrides (`"tier S"`, `"full gate"`) always win.

### Conductor–Executor Discipline (Orchestrator Mode)
- **Before approval:** Think, design, and verify — never edit workspace files.
- **After approval:** Dispatch **one atomic task** per native `exit_plan_mode` handoff pointing to its task file (`Goal`, `Out of Scope`, `Files to Read First`, `Verification`, `Re-plan if:`). Never hardcode an executor model name.
- **On `[plan review]` / report-back:** Inspect real diffs and command outputs. Re-dispatch the same task until verification and Senior Code Review pass cleanly.
- **Continue autonomously:** Close, sync, emit the ASD-STE100 summary, and dispatch the next `Ready` task. Stop only for a real decision, unmet dependency, open blocker, `ISSUES.md` scope call, or phase completion.

### 8-File Memory Bank Layout

```text
memory-bank/
├── project.md            # Scope, goals, users, non-goals (on demand)
├── architecture.md       # Stack, patterns, boundaries (split if >250 lines)
├── activeContext.md      # Cold-start pointer (max 40 lines)
├── decisionLog.md        # Append-only ADRs (DL-001+, on demand)
├── feedback.md           # Agent corrections & preferences (always read, max 40 rows)
├── ideas.md              # Verbatim user backlog (I-001+, on demand)
├── ISSUES.md             # Out-of-scope bug/gap quarantine (ISSUE-001+)
└── tasks/
    ├── _index.md         # Single source of truth + auto-computed phase summary
    ├── E1/
    │   └── E1.F1.T1-slug.md
    └── archive/
        └── E0/
```

---

## CLI & Hook Reference (`scripts/mb.mjs`)

| Command | Purpose |
|---|---|
| `hook-session-start` | Triggered automatically by `hooks.json`. Injects resolved `CLI:` path and context when `memory-bank/` exists (or a compact notice if `strictGlobal` is enabled); otherwise exits silently (`{}`). |
| `init <dir> [--name "..."] [--force]` | Scaffolds the 8-file `memory-bank/` layout and lean project `AGENTS.md`. |
| `sync <dir>` | Discovers unindexed active tasks, reconciles statuses into `tasks/_index.md`, and recomputes phase summary counts. |
| `check <dir> [--task <ID>]` | Enforces ID uniqueness, status parity, open `blocker` gate in `ISSUES.md`, dependency checks, and Git Checkpoint SHA on `Done` tasks. Exits `1` on errors. |
| `add-idea <dir> "<text>" [--category <cat>]` | Appends a permanent sequential `I-NNN` entry verbatim to `ideas.md` (escapes `|` in table cells). |
| `add-issue <dir> --found <ID> --belongs <ID> --severity <level> --title "..." --desc "..."` | Logs an out-of-scope `ISSUE-NNN` entry (`blocker`, `should-fix`, or `nice-to-have`). |
| `archive <dir> <phase>` | Moves a completed phase to `tasks/archive/<phase>/` and collapses it in `tasks/_index.md`. |

---

## Running Tests

The test suite uses only Node.js built-ins (`node:test`) and runs in CI across Ubuntu, macOS, and Windows (Node 18, 20, and 22):

```bash
node --test test/mb.test.mjs
```

---

## Repository Structure

```text
memory-bank/
├── plugin.json                              # Antigravity plugin manifest
├── hooks.json                               # SessionStart lifecycle hook
├── assets/
│   └── logo.png                             # 512×512 transparent MB monogram
├── rules/
│   └── AGENTS.md                            # Always-on Smart Hybrid kernel (~4.2 KB)
├── scripts/
│   └── mb.mjs                               # Zero-dependency Node.js CLI & hook runner
├── skills/
│   ├── mb-init/
│   │   ├── SKILL.md                         # Project initialization runbook
│   │   └── references/
│   │       └── project-agents-template.md   # Lean project AGENTS.md template (<= 120 lines)
│   ├── mb-plan/
│   │   └── SKILL.md                         # Tier L / /plan / /grill-me runbook
│   └── mb-close/
│       └── SKILL.md                         # Review, verify, checkpoint, sync & archive runbook
├── test/
│   └── mb.test.mjs                          # Zero-dependency cross-OS test suite
├── .github/workflows/
│   └── ci.yml                               # Ubuntu/macOS/Windows × Node 18/20/22 CI
├── LICENSE                                  # MIT License
└── README.md
```

---

## Author

**Koorosh Ghotb**
- Website: [kooroshghotb.dev](https://kooroshghotb.dev)
- Repository: [github.com/shahkoorosh/Memory-Bank](https://github.com/shahkoorosh/Memory-Bank)

## License

Released under the [MIT License](LICENSE).
