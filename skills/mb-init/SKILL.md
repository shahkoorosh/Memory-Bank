---
name: mb-init
description: >-
  Use this skill when the user asks to initialize, set up, or scaffold a Memory Bank
  for a project, or when starting to track a new repository with project AGENTS.md.
---

# Initialize Memory Bank (`mb-init`)

Scaffold the consolidated 8-file `memory-bank/` directory and a lean project `AGENTS.md` (max 120 lines).

## Steps

1. **Run the deterministic scaffold script:**
   ```bash
   node ~/.gemini/config/plugins/memory-bank/scripts/mb.mjs init "<workspaceDir>" --name "<Project Name>"
   ```
   Do not pass `--force` unless the user explicitly asks to overwrite existing Memory Bank files.

2. **Inspect the repository (if code already exists):**
   - Check package manifests (`package.json`, `pyproject.toml`, `pubspec.yaml`, etc.), directory layout, and git status.
   - Extract real `Dev`, `Build`, `Test`, `Lint`, and `Typecheck` commands.

3. **Populate the generated files concisely:**
   - `AGENTS.md` (max 120 lines): Fill identity, commands, architecture map, and hard conventions. Keep the Git-Checkpoint Protocol and Memory Bank Map intact. Never paste the global rule engine here.
   - `memory-bank/project.md` (max 250 lines): Goals, scope, target users, non-goals.
   - `memory-bank/architecture.md` (max 250 lines): Stack, key patterns, component boundaries, constraints.
   - `memory-bank/activeContext.md` (max 40 lines): Current focus and immediate next step.

4. **Validate the scaffold:**
   ```bash
   node ~/.gemini/config/plugins/memory-bank/scripts/mb.mjs check "<workspaceDir>"
   ```
   Fix any errors or warnings before finishing.

5. **Report in 80% ASD-STE100 format:**
   - **What changed**: List created files and key values filled.
   - **How it was verified**: Show `mb.mjs check` result.
   - **What is next**: Suggest the first task or planning step.

## Migrating an Existing v1 Memory Bank

For older 10-file `memory-bank/` repos (`projectbrief.md`, `productContext.md`, `systemPatterns.md`, `techContext.md`, `progress.md`, or a bloated project `AGENTS.md`):

1. Preview actions safely:
   ```bash
   node ~/.gemini/config/plugins/memory-bank/scripts/mb.mjs migrate "<workspaceDir>" --name "<Project Name>" --dry-run
   ```
2. Run the lossless migration (backs up originals to `memory-bank/v1-backup/<timestamp>/`, merges docs into `project.md` and `architecture.md`, retires `progress.md`, upgrades `tasks/_index.md`, and replaces bloated legacy `AGENTS.md`):
   ```bash
   node ~/.gemini/config/plugins/memory-bank/scripts/mb.mjs migrate "<workspaceDir>" --name "<Project Name>"
   ```
3. Move any custom project rules from `memory-bank/v1-backup/<timestamp>/AGENTS.md` into the new `AGENTS.md`, then verify with `mb.mjs check "<workspaceDir>"`.
