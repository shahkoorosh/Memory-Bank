---
name: mb-init
description: >-
  Use this skill when the user asks to initialize, set up, or scaffold a Memory Bank
  for a project, or when starting to track a new repository with project AGENTS.md.
---

# Initialize Memory Bank (`mb-init`)

Scaffold the consolidated 8-file `memory-bank/` directory and a lean project `AGENTS.md` (max 120 lines).

## Steps

Use the `CLI:` command injected by `SessionStart`, or resolve [scripts/mb.mjs](../../scripts/mb.mjs) relative to this skill file.

1. **Run the deterministic scaffold script:**
   ```bash
   node "<path-to-mb.mjs>" init "<workspaceDir>" --name "<Project Name>"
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
   node "<path-to-mb.mjs>" check "<workspaceDir>"
   ```
   Fix any errors or warnings before finishing.

5. **Report in 80% ASD-STE100 format:**
   - **What changed**: List created files and key values filled.
   - **How it was verified**: Show `mb.mjs check` result.
   - **What is next**: Suggest the first task or planning step.
