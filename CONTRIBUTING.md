# Contributing to Memory-Bank

Thank you for contributing to the Antigravity Memory Bank plugin.

## Standards
- Keep the CLI zero-dependency (Node.js built-ins only).
- Keep documentation and agent-facing prompts aligned with the 80% ASD-STE100 standard (active voice, short sentences, plain direct verbs).
- Preserve Smart Hybrid activation rules so projects without `memory-bank/` stay lightweight.
- Never include personal paths, private tokens, or machine-specific commands.

## Running Tests

Run the full test suite before opening a Pull Request:

```bash
node --test test/mb.test.mjs
```

CI runs this suite across `ubuntu-latest`, `macos-latest`, and `windows-latest` on Node.js 18, 20, and 22.

## Pull Request Checklist
1. Create a focused branch from `main`.
2. Add or update tests in `test/mb.test.mjs` for behavior changes.
3. Confirm `node --test test/mb.test.mjs` passes locally.
4. Keep your PR description concise: what changed, why, and how it was verified.
