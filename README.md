<p align="center">
  <img src="assets/logo.png" width="120" alt="Memory Bank Logo" />
</p>

<h1 align="center">Memory Bank for Antigravity</h1>

<p align="center">
  Persistent project memory, tiered <code>S</code>/<code>M</code>/<code>L</code> planning and review gates, 80% ASD-STE100 outputs, Conductor–Executor orchestration discipline, and deterministic session-start automation — packaged as one lightweight Antigravity plugin.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Antigravity-Plugin-111111?style=flat-square" alt="Antigravity Plugin" />
  <img src="https://img.shields.io/badge/version-2.1.0-FFC799?style=flat-square&labelColor=1a1b1d" alt="Version 2.1.0" />
  <img src="https://img.shields.io/badge/Node.js-18%2B%20(zero%20deps)-339933?style=flat-square" alt="Node.js 18+ zero dependencies" />
  <img src="https://img.shields.io/badge/license-MIT-blue?style=flat-square" alt="MIT License" />
</p>

---

## Why Memory Bank v2?

Classic prompt-based Memory Banks break down on real projects: giant rule files get truncated, counts drift across duplicate files, and every bug fix pays the same planning tax as a full architecture rewrite.

| Challenge | Classic / v1 Memory Bank | Memory Bank v2 (This Plugin) |
|---|---|---|
| **Context budget** | 25 KB+ monolithic rule (hits 24 KB truncation cliff) | **~4.2 KB always-on kernel** + on-demand skills |
| **File overlap** | 10 files with 3× duplicated task status | **8 zero-overlap files** + auto-computed `_index.md` rollups |
| **Enforcement** | 100% LLM obedience | **Deterministic `SessionStart` hook + Node.js CLI validator** |
| **Planning & review** | Fights `/plan`, `/grill-me`, and Orchestrator mode | **Pairs natively** with `/plan`, `/grill-me`, and Conductor–Executor loops |
| **Output clarity** | Free-form walls of text | **80% ASD-STE100** structured Plan Gates and Task Summaries |
| **Legacy projects** | Manual rewrite required | **Lossless `mb.mjs migrate`** with automatic `v1-backup/` |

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

> **Upgrading from an older global `GEMINI.md` or `config/AGENTS.md` rule?** Back up and remove those standalone files so they do not duplicate `rules/AGENTS.md`.

### Requirements
- **Antigravity** (with plugin & hook support)
- **Node.js 18+** (uses only built-in `node:fs`, `node:path`, `node:child_process`, `node:url`)
- **Git** (optional — falls back cleanly to `non-git` checkpoints when a workspace has no `.git`)

---

## Quick Start

### 1. Initialize a new project
Ask Antigravity:
> *"Initialize Memory Bank for this project"*

Or run the CLI directly:
```bash
node ~/.gemini/config/plugins/memory-bank/scripts/mb.mjs init /path/to/project --name "My App"
```

This creates a lean project `AGENTS.md` (max 120 lines) plus the consolidated 8-file `memory-bank/` folder.

### 2. Migrate an existing v1 (10-file) Memory Bank project
Preview first (read-only):
```bash
node ~/.gemini/config/plugins/memory-bank/scripts/mb.mjs migrate /path/to/project --name "My App" --dry-run
```
Then migrate losslessly:
```bash
node ~/.gemini/config/plugins/memory-bank/scripts/mb.mjs migrate /path/to/project --name "My App"
```
- Backs up your original `memory-bank/` and `AGENTS.md` to `memory-bank/v1-backup/<timestamp>/`.
- Merges `projectbrief.md` + `productContext.md` → `project.md`, and `systemPatterns.md` + `techContext.md` → `architecture.md` verbatim.
- Retires `progress.md` (replaced by auto-computed `<!-- mb:summary -->` rollups in `tasks/_index.md`).
- Replaces bloated legacy pasted `AGENTS.md` rules with the lean v2 template while leaving custom project `AGENTS.md` files untouched.

### 3. Plan, execute, and close tasks
- **Always active:** You do not need to remember `/plan` or `/grill-me`. Any natural-language planning request (*"make a plan for X"*, *"design Y"*) automatically triggers the full Tier `L` workflow (`mb-plan`).
- **With `/grill-me`:** The interview runs as Stage 1 (>96% confidence) with no duplicate questions, then flows directly into the Ranked Risk Matrix, ASD-STE100 Plan Gate, and task decomposition.
- **With `/plan`:** `mb-plan` finishes all gates before handoff and writes executable task handoff packets into `memory-bank/tasks/`.
- **Capture ideas anytime:** Prefix any thought with `IDEA:` — the agent logs it verbatim to `memory-bank/ideas.md` with a permanent sequential ID (`I-001+`) and continues without derailing the turn.
- **Close tasks cleanly:** `mb-close` runs Senior Code Review, verifies commands, enforces the `ISSUES.md` blocker gate, records the Git Checkpoint SHA, syncs rollups, and outputs an ASD-STE100 Task Summary.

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

### 80% ASD-STE100 Output Standard
Every **Plan Gate** and **Task Completion Summary** uses active voice, max 20–25 words per sentence, plain direct verbs, one term per concept, conditions first, and bullets/tables for 3+ items:
- **Plan Gate headings:** `What it is` · `Impact of choices` · `End result`
- **Task Summary headings:** `What changed` · `How it was verified` · `What is next` (+ Commit SHA and phase `X/Y` count in Memory Bank repos)

### Consolidated 8-File Memory Bank Layout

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

Invoke with:
```bash
node ~/.gemini/config/plugins/memory-bank/scripts/mb.mjs <command> [args]
```

| Command | Purpose |
|---|---|
| `hook-session-start` | Triggered automatically by `hooks.json`. Exits silently (`{}`) if no `memory-bank/` exists; otherwise injects active phase summary, active tasks, open blockers, `activeContext.md`, `feedback.md`, and `git status`/`log` drift (capped at 4 KB). |
| `init <dir> [--name "..."] [--force]` | Scaffolds the 8-file `memory-bank/` layout and lean project `AGENTS.md`. |
| `migrate <dir> [--name "..."] [--dry-run]` | Losslessly upgrades a v1 10-file Memory Bank repo to v2 with full backup in `memory-bank/v1-backup/<timestamp>/`. |
| `sync <dir>` | Discovers unindexed active tasks, reconciles statuses into `tasks/_index.md`, and recomputes phase summary counts. |
| `check <dir> [--task <ID>]` | Enforces ID uniqueness, status parity, open `blocker` gate in `ISSUES.md`, dependency checks, and Git Checkpoint SHA on `Done` tasks. Exits `1` on errors. |
| `add-idea <dir> "<text>" [--category <cat>]` | Appends a permanent sequential `I-NNN` entry verbatim to `ideas.md` (escapes `|` in table cells). |
| `add-issue <dir> --found <ID> --belongs <ID> --severity <level> --title "..." --desc "..."` | Logs an out-of-scope `ISSUE-NNN` entry (`blocker`, `should-fix`, or `nice-to-have`). |
| `archive <dir> <phase>` | Moves a completed phase to `tasks/archive/<phase>/` and collapses it in `tasks/_index.md`. |

---

## Repository Structure

```text
memory-bank/
├── plugin.json                              # Antigravity plugin manifest
├── hooks.json                               # SessionStart lifecycle hook
├── assets/
│   └── logo.png                             # 512×512 transparent MB monogram
├── rules/
│   └── AGENTS.md                            # Always-on lean global kernel (~4.2 KB)
├── scripts/
│   └── mb.mjs                               # Zero-dependency Node.js CLI & hook runner
├── skills/
│   ├── mb-init/
│   │   ├── SKILL.md                         # Init & v1→v2 migration runbook
│   │   └── references/
│   │       └── project-agents-template.md   # Lean project AGENTS.md template (<= 120 lines)
│   ├── mb-plan/
│   │   └── SKILL.md                         # Tier L / /plan / /grill-me runbook
│   └── mb-close/
│       └── SKILL.md                         # Review, verify, checkpoint, sync & archive runbook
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
