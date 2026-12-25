#!/usr/bin/env node
/**
 * Memory Bank CLI & Antigravity Hook Runner (zero dependencies, Node.js ESM).
 * Subcommands:
 *   hook-session-start
 *   init <workspaceDir> [--name "Project Name"] [--force]
 *   migrate <workspaceDir> [--name "Project Name"] [--dry-run]
 *   check <workspaceDir> [--task <ID>]
 *   sync <workspaceDir>
 *   add-idea <workspaceDir> <verbatimText> [--category <cat>]
 *   add-issue <workspaceDir> --found <ID> --belongs <ID> --severity <level> --title "<title>" --desc "<desc>"
 *   archive <workspaceDir> <phase>
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PLUGIN_ROOT = path.resolve(__dirname, '..');
const AGENTS_TEMPLATE_PATH = path.join(
  PLUGIN_ROOT,
  'skills',
  'mb-init',
  'references',
  'project-agents-template.md',
);

const SUMMARY_START = '<!-- mb:summary:start -->';
const SUMMARY_END = '<!-- mb:summary:end -->';
const VALID_SEVERITIES = new Set(['blocker', 'should-fix', 'nice-to-have']);
const LEGACY_FILES = ['projectbrief.md', 'productContext.md', 'systemPatterns.md', 'techContext.md', 'progress.md'];

// ---------------------------------------------------------------------------
// File & text helpers
// ---------------------------------------------------------------------------

function readText(filePath) {
  return fs.readFileSync(filePath, 'utf8').replace(/\r\n/g, '\n');
}

function writeText(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content.replace(/\r\n/g, '\n'), 'utf8');
}

function exists(filePath) {
  try {
    fs.accessSync(filePath);
    return true;
  } catch {
    return false;
  }
}

function isDir(filePath) {
  try {
    return fs.statSync(filePath).isDirectory();
  } catch {
    return false;
  }
}

function escapeCell(value) {
  return String(value ?? '').replace(/\r?\n/g, ' ').replace(/\|/g, '\\|').trim();
}

function splitMarkdownRow(line) {
  const trimmed = line.trim();
  if (!trimmed.startsWith('|')) return null;
  // Strip leading and trailing pipe
  let inner = trimmed.slice(1);
  if (inner.endsWith('|') && !inner.endsWith('\\|')) {
    inner = inner.slice(0, -1);
  }
  const cells = [];
  let cur = '';
  for (let i = 0; i < inner.length; i += 1) {
    const ch = inner[i];
    if (ch === '\\' && inner[i + 1] === '|') {
      cur += '|';
      i += 1;
    } else if (ch === '|') {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

function isSeparatorRow(cells) {
  return Array.isArray(cells) && cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function runGit(cwd, args) {
  try {
    return execFileSync('git', args, {
      cwd,
      timeout: 2000,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).replace(/\r\n/g, '\n').trim();
  } catch {
    return null;
  }
}

function hasGitRepo(workspaceDir) {
  let cur = path.resolve(workspaceDir);
  while (true) {
    if (exists(path.join(cur, '.git'))) return true;
    const parent = path.dirname(cur);
    if (parent === cur) return false;
    cur = parent;
  }
}

function findMemoryBankRoot(startDir) {
  if (!startDir) return null;
  let cur = path.resolve(startDir);
  while (true) {
    if (isDir(path.join(cur, 'memory-bank'))) return cur;
    if (exists(path.join(cur, '.git'))) return null;
    const parent = path.dirname(cur);
    if (parent === cur) return null;
    cur = parent;
  }
}

function parseFlags(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token.startsWith('--')) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith('--')) {
        flags[key] = next;
        i += 1;
      } else {
        flags[key] = true;
      }
    } else {
      positional.push(token);
    }
  }
  return { positional, flags };
}

function fail(message, code = 1) {
  process.stderr.write(`Error: ${message}\n`);
  process.exit(code);
}

function truncateText(text, maxChars) {
  if (text.length <= maxChars) return text;
  return `${text.slice(0, Math.max(0, maxChars - 18)).trimEnd()}\n... (truncated)`;
}

// ---------------------------------------------------------------------------
// Parsers
// ---------------------------------------------------------------------------

function parseIndexMasterTable(content) {
  const lines = content.split('\n');
  let headerIdx = -1;
  let endIdx = lines.length;
  const rows = [];

  for (let i = 0; i < lines.length; i += 1) {
    const cells = splitMarkdownRow(lines[i]);
    if (cells && cells[0].toLowerCase() === 'id' && cells.length >= 6) {
      headerIdx = i;
      const sepIdx = i + 1;
      let j = sepIdx + 1;
      for (; j < lines.length; j += 1) {
        const rowCells = splitMarkdownRow(lines[j]);
        if (!rowCells || rowCells.length < 6) {
          endIdx = j;
          break;
        }
        if (isSeparatorRow(rowCells)) continue;
        rows.push({
          id: rowCells[0],
          title: rowCells[1],
          phase: rowCells[2],
          status: rowCells[3],
          dependsOn: rowCells[4],
          file: rowCells[5],
        });
      }
      if (endIdx === lines.length && j === lines.length) {
        endIdx = lines.length;
      }
      break;
    }
  }

  return { headerIdx, endIdx, rows, lines };
}

function parseTaskFileMeta(filePath) {
  const text = readText(filePath);
  const titleMatch = text.match(/^#\s+\[([^\]]+)\]\s+(.+)$/m);
  const meta = {
    id: titleMatch ? titleMatch[1].trim() : null,
    title: titleMatch ? titleMatch[2].trim() : null,
    status: null,
    phase: null,
    dependsOn: '-',
    gitCheckpoint: '-',
  };

  for (const line of text.split('\n')) {
    const m = line.match(/^(?:-\s+)?\*\*([^*]+?):\*\*\s*(.*)$/);
    if (!m) continue;
    const key = m[1].trim().toLowerCase();
    const val = m[2].trim();
    if (key === 'status') meta.status = val;
    else if (key === 'phase') meta.phase = val;
    else if (key === 'depends on') meta.dependsOn = val || '-';
    else if (key === 'git checkpoint') meta.gitCheckpoint = val || '-';
  }

  if (!meta.id) {
    const base = path.basename(filePath, '.md');
    const idMatch = base.match(/^(E\d+\.F\d+\.T\d+)/i);
    if (idMatch) meta.id = idMatch[1];
  }
  if (!meta.phase && meta.id) {
    const pMatch = meta.id.match(/^(E\d+)/i);
    if (pMatch) meta.phase = pMatch[1];
  }
  if (!meta.title) {
    meta.title = path.basename(filePath, '.md');
  }

  return meta;
}

function parseIssues(filePath) {
  if (!exists(filePath)) return [];
  const text = readText(filePath);
  const entries = [];
  const headerRe = /^##\s+\[(ISSUE-\d+)\]\s+(.+)$/gm;
  const matches = [...text.matchAll(headerRe)];

  for (let i = 0; i < matches.length; i += 1) {
    const start = matches[i].index;
    const end = i + 1 < matches.length ? matches[i + 1].index : text.length;
    const block = text.slice(start, end);
    const getField = (name) => {
      const re = new RegExp(`^-\\s+\\*\\*${name}:\\*\\*\\s*(.+)$`, 'mi');
      const m = block.match(re);
      return m ? m[1].trim() : '';
    };
    entries.push({
      id: matches[i][1],
      title: matches[i][2].trim(),
      foundIn: getField('Found while working on'),
      belongsTo: getField('Belongs to'),
      severity: getField('Severity').toLowerCase(),
      description: getField('Description'),
      status: getField('Status').toLowerCase(),
    });
  }
  return entries;
}

function parseTableIds(filePath, idPattern) {
  if (!exists(filePath)) return [];
  const ids = [];
  for (const line of readText(filePath).split('\n')) {
    const cells = splitMarkdownRow(line);
    if (!cells || isSeparatorRow(cells)) continue;
    const hit = cells.find((c) => idPattern.test(c));
    if (hit) ids.push(hit.trim());
  }
  return ids;
}

function parseDependsList(dependsStr) {
  if (!dependsStr || dependsStr === '-' || dependsStr.toLowerCase() === 'none') return [];
  return dependsStr
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s && s !== '-');
}

function isArchivedStatus(status) {
  return String(status ?? '').toLowerCase().startsWith('archived');
}

function findUnindexedTaskFiles(mbDir, indexedRelPaths) {
  const tasksDir = path.join(mbDir, 'tasks');
  if (!isDir(tasksDir)) return [];
  const found = [];
  const entries = fs.readdirSync(tasksDir, { withFileTypes: true });
  for (const ent of entries) {
    if (!ent.isDirectory()) continue;
    if (ent.name === 'archive') continue;
    const phaseDir = path.join(tasksDir, ent.name);
    for (const fileEnt of fs.readdirSync(phaseDir, { withFileTypes: true })) {
      if (!fileEnt.isFile() || !fileEnt.name.endsWith('.md')) continue;
      const rel = `tasks/${ent.name}/${fileEnt.name}`;
      if (!indexedRelPaths.has(rel)) {
        found.push({ rel, full: path.join(phaseDir, fileEnt.name), phase: ent.name });
      }
    }
  }
  return found.sort((a, b) => a.rel.localeCompare(b.rel));
}

function computeSummaryBlock(rows) {
  const byPhase = new Map();
  for (const r of rows) {
    const phase = r.phase || 'Unknown';
    if (!byPhase.has(phase)) {
      byPhase.set(phase, { done: 0, inProgress: 0, blocked: 0, ready: 0, other: 0, total: 0, archived: false });
    }
    const bucket = byPhase.get(phase);
    const st = String(r.status ?? '').toLowerCase();
    if (isArchivedStatus(st)) {
      bucket.archived = true;
      continue;
    }
    bucket.total += 1;
    if (st === 'done') bucket.done += 1;
    else if (st === 'in progress') bucket.inProgress += 1;
    else if (st === 'blocked') bucket.blocked += 1;
    else if (st === 'ready') bucket.ready += 1;
    else bucket.other += 1;
  }

  const lines = [
    SUMMARY_START,
    '| Phase | Done | In Progress | Blocked | Ready | Other | Total | State |',
    '|---|---:|---:|---:|---:|---:|---:|---|',
  ];

  if (byPhase.size === 0) {
    lines.push('| - | 0 | 0 | 0 | 0 | 0 | 0 | Empty |');
  } else {
    for (const [phase, b] of [...byPhase.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
      if (b.archived && b.total === 0) {
        lines.push(`| ${phase} | - | - | - | - | - | - | Archived |`);
      } else {
        const state = b.total > 0 && b.done === b.total ? 'Complete' : b.inProgress > 0 ? 'Active' : b.blocked > 0 ? 'Blocked' : 'Pending';
        lines.push(`| ${phase} | ${b.done} | ${b.inProgress} | ${b.blocked} | ${b.ready} | ${b.other} | ${b.total} | ${state} |`);
      }
    }
  }

  lines.push(SUMMARY_END);
  return lines.join('\n');
}

function renderIndexFile(prefixLines, rows, suffixLines) {
  const summaryBlock = computeSummaryBlock(rows);
  const tableHeader = [
    '## Tasks',
    '',
    '| ID | Title | Phase | Status | Depends On | File |',
    '|---|---|---|---|---|---|',
  ];
  const tableRows = rows.map(
    (r) =>
      `| ${escapeCell(r.id)} | ${escapeCell(r.title)} | ${escapeCell(r.phase)} | ${escapeCell(r.status)} | ${escapeCell(r.dependsOn)} | ${escapeCell(r.file)} |`,
  );

  // Strip old summary block or trailing header from prefix if present
  let prefix = prefixLines.join('\n');
  const startIdx = prefix.indexOf(SUMMARY_START);
  const endIdx = prefix.indexOf(SUMMARY_END);
  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    prefix = `${prefix.slice(0, startIdx)}${summaryBlock}${prefix.slice(endIdx + SUMMARY_END.length)}`;
  } else {
    prefix = `# Tasks Index\n\n## Phase Summary\n\n${summaryBlock}`;
  }

  const trimmedPrefix = prefix.replace(/\n*## Tasks[\s\S]*$/, '').trimEnd();
  const suffix = suffixLines.join('\n').trim();
  return `${trimmedPrefix}\n\n${tableHeader.join('\n')}\n${tableRows.join('\n')}${tableRows.length ? '\n' : ''}${suffix ? `\n${suffix}\n` : ''}`;
}

function nextSequentialId(text, prefix) {
  const re =
    prefix === 'ISSUE'
      ? /^##\s+\[ISSUE-(\d+)\]/gm
      : prefix === 'I'
        ? /^(?:\|\s*I-(\d+)\s*\||###\s+I-(\d+)\b)/gm
        : new RegExp(`\\b${prefix}-(\\d+)\\b`, 'g');
  let max = 0;
  for (const m of text.matchAll(re)) {
    const rawNum = m[1] || m[2];
    const n = Number.parseInt(rawNum, 10);
    if (Number.isFinite(n) && n > max) max = n;
  }
  return `${prefix}-${String(max + 1).padStart(3, '0')}`;
}

// ---------------------------------------------------------------------------
// Subcommands
// ---------------------------------------------------------------------------

function getResolvedCliCommand() {
  return `node "${__filename.replace(/\\/g, '/')}"`;
}

function isStrictGlobalEnabled() {
  try {
    const configPath = process.env.MB_CONFIG_PATH || path.join(os.homedir(), '.gemini', 'memory-bank.json');
    if (!exists(configPath)) return false;
    const parsed = JSON.parse(readText(configPath));
    return parsed && parsed.strictGlobal === true;
  } catch {
    return false;
  }
}

function cmdHookSessionStart() {
  try {
    const raw = fs.readFileSync(0, 'utf8').trim();
    const payload = raw ? JSON.parse(raw) : {};
    const candidates = [];
    if (Array.isArray(payload.workspacePaths)) {
      candidates.push(...payload.workspacePaths);
    }
    if (payload.cwd) {
      candidates.push(payload.cwd);
    }

    let workspaceRoot = null;
    for (const dir of candidates) {
      const found = findMemoryBankRoot(dir);
      if (found) {
        workspaceRoot = found;
        break;
      }
    }

    const strictGlobal = isStrictGlobalEnabled();
    const cliCmd = getResolvedCliCommand();

    if (!workspaceRoot) {
      if (strictGlobal) {
        const notice = `[Memory Bank] Strict Global Mode active (memory-bank.json). Full S/M/L gates, ASD-STE100 outputs, and Senior Code Review apply to all coding tasks.\nCLI: ${cliCmd}`;
        process.stdout.write(
          JSON.stringify({
            injectSteps: [
              {
                systemMessage: {
                  systemMessage: notice,
                },
              },
            ],
          }),
        );
        return;
      }
      process.stdout.write('{}');
      return;
    }

    const mbDir = path.join(workspaceRoot, 'memory-bank');
    const headerLines = [`[Memory Bank Context — ${path.basename(workspaceRoot)}]`, `CLI: ${cliCmd}`];
    if (strictGlobal) headerLines.push('Mode: Strict Global');
    const sections = [headerLines.join('\n')];

    // 1. Phase summary + active tasks
    const indexPath = path.join(mbDir, 'tasks', '_index.md');
    let activeTaskIds = new Set();
    if (exists(indexPath)) {
      const indexText = readText(indexPath);
      const sIdx = indexText.indexOf(SUMMARY_START);
      const eIdx = indexText.indexOf(SUMMARY_END);
      if (sIdx !== -1 && eIdx !== -1 && eIdx > sIdx) {
        const summary = indexText
          .slice(sIdx + SUMMARY_START.length, eIdx)
          .trim();
        sections.push(`## Phase Summary\n${summary}`);
      }
      const { rows } = parseIndexMasterTable(indexText);
      const activeRows = rows.filter((r) => {
        const st = String(r.status ?? '').toLowerCase();
        return st === 'in progress' || st === 'blocked' || st === 'ready';
      });
      for (const r of activeRows) activeTaskIds.add(r.id);
      if (activeRows.length > 0) {
        sections.push(
          `## Active Tasks\n${activeRows
            .map((r) => `- [${r.id}] ${r.title} (${r.status}) — ${r.file}`)
            .join('\n')}`,
        );
      }
    } else if (exists(path.join(mbDir, 'progress.md'))) {
      sections.push(`## Legacy Progress (progress.md)\n${truncateText(readText(path.join(mbDir, 'progress.md')).trim(), 600)}`);
    }

    // 2. Open blockers / issues for active tasks
    const issues = parseIssues(path.join(mbDir, 'ISSUES.md'));
    const relevantIssues = issues.filter(
      (iss) =>
        iss.status.startsWith('open') &&
        (iss.severity === 'blocker' || activeTaskIds.has(iss.belongsTo)),
    );
    if (relevantIssues.length > 0) {
      const blockersFirst = [...relevantIssues].sort((a, b) =>
        a.severity === 'blocker' && b.severity !== 'blocker' ? -1 : 1,
      );
      sections.push(
        `## Open Issues / Blockers\n${blockersFirst
          .map((i) => `- [${i.id}] (${i.severity}) belongs to ${i.belongsTo}: ${i.title}`)
          .join('\n')}`,
      );
    }

    // 3. Active context
    const activeCtxPath = path.join(mbDir, 'activeContext.md');
    if (exists(activeCtxPath)) {
      sections.push(`## activeContext.md\n${truncateText(readText(activeCtxPath).trim(), 700)}`);
    }

    // 4. Feedback (always included, capped safely at 1,500 chars)
    const feedbackPath = path.join(mbDir, 'feedback.md');
    if (exists(feedbackPath)) {
      sections.push(`## feedback.md\n${truncateText(readText(feedbackPath).trim(), 1500)}`);
    }

    // 5. Git drift
    if (hasGitRepo(workspaceRoot)) {
      const status = runGit(workspaceRoot, ['status', '--short']);
      const log = runGit(workspaceRoot, ['log', '-n', '5', '--oneline']);
      const gitLines = [];
      if (status !== null) gitLines.push(`status:\n${status || '(clean)'}`);
      if (log !== null) gitLines.push(`recent commits:\n${log || '(none)'}`);
      if (gitLines.length > 0) {
        sections.push(`## Git Drift\n${gitLines.join('\n')}`);
      }
    }

    const briefing = truncateText(sections.join('\n\n'), 4000);
    process.stdout.write(
      JSON.stringify({
        injectSteps: [
          {
            systemMessage: {
              systemMessage: briefing,
            },
          },
        ],
      }),
    );
  } catch {
    // Fail open cleanly on any unexpected error.
    process.stdout.write('{}');
  }
}

function cmdInit(positional, flags) {
  const workspaceDir = positional[0];
  if (!workspaceDir) fail('Usage: mb.mjs init <workspaceDir> [--name "Project Name"] [--force]');
  const root = path.resolve(workspaceDir);
  const name = typeof flags.name === 'string' && flags.name.trim() ? flags.name.trim() : path.basename(root);
  const force = Boolean(flags.force);
  const mbDir = path.join(root, 'memory-bank');

  fs.mkdirSync(path.join(mbDir, 'tasks', 'archive'), { recursive: true });

  const templateAgents = exists(AGENTS_TEMPLATE_PATH)
    ? readText(AGENTS_TEMPLATE_PATH).replaceAll('{{PROJECT_NAME}}', name)
    : `# ${name} — Project Guide\n`;

  const files = [
    [
      path.join(root, 'AGENTS.md'),
      templateAgents,
    ],
    [
      path.join(mbDir, 'project.md'),
      `# ${name} — Project Overview\n\n## Goals\n- Define core project goals and success criteria.\n\n## Users\n- Define primary users.\n\n## Scope\n- In scope:\n- Out of scope (non-goals):\n`,
    ],
    [
      path.join(mbDir, 'architecture.md'),
      `# ${name} — Architecture & Tech Context\n\n> Split into \`architecture/index.md\` + topic files if this file exceeds 250 lines.\n\n## Stack\n- Runtime / Language:\n- Frameworks / Libraries:\n- Storage / External Services:\n\n## Patterns & Boundaries\n- Key architectural decisions and module boundaries.\n\n## Constraints\n- Performance, security, or deployment constraints.\n`,
    ],
    [
      path.join(mbDir, 'activeContext.md'),
      `# Active Context\n\n> Keep this file under 40 lines. Cold-start pointer only.\n\n- **Current phase:** Not started\n- **Active task:** None\n- **Recent change:** Initialized Memory Bank (${todayIso()})\n- **Next step:** Plan the first Epic/Feature or create the first task.\n`,
    ],
    [
      path.join(mbDir, 'decisionLog.md'),
      `# Decision Log\n\nAppend-only ADRs. Mark superseded entries rather than deleting them.\n\n| Date | ID | Context | Decision | Alternatives Considered | Rationale | Related Task |\n|---|---|---|---|---|---|---|\n`,
    ],
    [
      path.join(mbDir, 'feedback.md'),
      `# Feedback Log\n\nAlways read at session start. Keep <= 40 rows; consolidate older rows into \`tasks/archive/feedback-archive.md\`.\n\n| Date | Type | Note | Context / Task |\n|---|---|---|---|\n`,
    ],
    [
      path.join(mbDir, 'ideas.md'),
      `# Ideas Backlog\n\nUser ideas captured verbatim via \`IDEA:\`. Permanent sequential IDs (\`I-001+\`).\n\n## Index\n\n| ID | Date | Summary | Category | Status | Related |\n|---|---|---|---|---|---|\n\n## Details\n`,
    ],
    [
      path.join(mbDir, 'ISSUES.md'),
      `# Out-of-Scope Issues\n\nAppend-only quarantine for bugs/gaps spotted outside the active task. Checked at task start and close.\n`,
    ],
    [
      path.join(mbDir, 'tasks', '_index.md'),
      `# Tasks Index\n\n## Phase Summary\n\n${computeSummaryBlock([])}\n\n## Tasks\n\n| ID | Title | Phase | Status | Depends On | File |\n|---|---|---|---|---|---|\n`,
    ],
  ];

  const created = [];
  const skipped = [];
  for (const [target, content] of files) {
    if (exists(target) && !force) {
      skipped.push(path.relative(root, target));
      continue;
    }
    writeText(target, content);
    created.push(path.relative(root, target));
  }

  console.log(`Initialized Memory Bank for "${name}" at ${root}`);
  if (created.length) console.log(`Created: ${created.join(', ')}`);
  if (skipped.length) console.log(`Skipped (already exists): ${skipped.join(', ')}`);
}

function copyDirRecursive(srcDir, dstDir, skipNames = new Set()) {
  if (!isDir(srcDir)) return;
  fs.mkdirSync(dstDir, { recursive: true });
  for (const ent of fs.readdirSync(srcDir, { withFileTypes: true })) {
    if (skipNames.has(ent.name)) continue;
    const from = path.join(srcDir, ent.name);
    const to = path.join(dstDir, ent.name);
    if (ent.isDirectory()) {
      copyDirRecursive(from, to, skipNames);
    } else if (ent.isFile()) {
      fs.copyFileSync(from, to);
    }
  }
}

function isLegacyAgentsFile(content) {
  const lineCount = content.split('\n').length;
  return (
    content.includes("# Antigravity's Memory Bank") ||
    content.includes('my memory resets completely between sessions') ||
    (lineCount > 200 && content.includes('Memory Bank'))
  );
}

function cmdMigrate(positional, flags) {
  const workspaceDir = positional[0];
  if (!workspaceDir) fail('Usage: mb.mjs migrate <workspaceDir> [--name "Project Name"] [--dry-run]');
  const root = path.resolve(workspaceDir);
  const mbDir = path.join(root, 'memory-bank');
  if (!isDir(mbDir)) fail(`No memory-bank/ directory found at ${root}. Use "init" for new projects.`);

  const name = typeof flags.name === 'string' && flags.name.trim() ? flags.name.trim() : path.basename(root);
  const dryRun = Boolean(flags['dry-run']);
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const backupDir = path.join(mbDir, 'v1-backup', timestamp);

  const hasLegacy = (f) => exists(path.join(mbDir, f));
  const legacyBrief = hasLegacy('projectbrief.md');
  const legacyProduct = hasLegacy('productContext.md');
  const legacyPatterns = hasLegacy('systemPatterns.md');
  const legacyTech = hasLegacy('techContext.md');
  const legacyProgress = hasLegacy('progress.md');

  const projectExists = exists(path.join(mbDir, 'project.md'));
  const archExists = exists(path.join(mbDir, 'architecture.md'));
  const rootAgentsPath = path.join(root, 'AGENTS.md');
  const rootAgentsExists = exists(rootAgentsPath);
  const rootAgentsLegacy = rootAgentsExists && isLegacyAgentsFile(readText(rootAgentsPath));

  const actions = [];
  actions.push(`Backup existing memory-bank/ (excluding v1-backup/) and root AGENTS.md -> memory-bank/v1-backup/${timestamp}/`);

  if (!projectExists && (legacyBrief || legacyProduct)) {
    const src = [legacyBrief && 'projectbrief.md', legacyProduct && 'productContext.md'].filter(Boolean).join(' + ');
    actions.push(`Create project.md from ${src} and remove legacy file(s)`);
  } else if (projectExists && (legacyBrief || legacyProduct)) {
    actions.push('Leave existing project.md untouched (warn: legacy brief/product files still present)');
  } else if (!projectExists) {
    actions.push('Create starter project.md');
  }

  if (!archExists && (legacyPatterns || legacyTech)) {
    const src = [legacyPatterns && 'systemPatterns.md', legacyTech && 'techContext.md'].filter(Boolean).join(' + ');
    actions.push(`Create architecture.md from ${src} and remove legacy file(s)`);
  } else if (archExists && (legacyPatterns || legacyTech)) {
    actions.push('Leave existing architecture.md untouched (warn: legacy patterns/tech files still present)');
  } else if (!archExists) {
    actions.push('Create starter architecture.md');
  }

  if (legacyProgress) {
    actions.push('Remove progress.md (backed up; tasks/_index.md now auto-computes rollups)');
  }

  const missingCore = [];
  for (const rel of ['activeContext.md', 'decisionLog.md', 'feedback.md', 'ideas.md', 'ISSUES.md', 'tasks/_index.md']) {
    if (!exists(path.join(mbDir, rel))) missingCore.push(rel);
  }
  if (missingCore.length) {
    actions.push(`Create missing v2 file(s): ${missingCore.join(', ')}`);
  }
  actions.push('Sync tasks/_index.md to add auto-computed <!-- mb:summary --> rollups');

  if (!rootAgentsExists) {
    actions.push('Create lean v2 project AGENTS.md');
  } else if (rootAgentsLegacy) {
    actions.push(`Replace bloated legacy AGENTS.md with lean v2 template (original saved in v1-backup/${timestamp}/AGENTS.md)`);
  } else {
    actions.push('Leave existing lean/custom AGENTS.md untouched');
  }

  if (dryRun) {
    console.log(`Dry run: planned migration for "${name}" at ${root}`);
    for (const a of actions) console.log(`- ${a}`);
    return;
  }

  // 1. Lossless backup
  copyDirRecursive(mbDir, backupDir, new Set(['v1-backup']));
  if (rootAgentsExists) {
    fs.copyFileSync(rootAgentsPath, path.join(backupDir, 'AGENTS.md'));
  }

  // 2. Ensure tasks/archive exists
  fs.mkdirSync(path.join(mbDir, 'tasks', 'archive'), { recursive: true });

  // 3. Consolidate project.md
  if (!projectExists && (legacyBrief || legacyProduct)) {
    const parts = [`# ${name} — Project Overview`];
    if (legacyBrief) {
      parts.push(`\n## Project Brief\n\n${readText(path.join(mbDir, 'projectbrief.md')).trim()}`);
    }
    if (legacyProduct) {
      parts.push(`\n## Product Context\n\n${readText(path.join(mbDir, 'productContext.md')).trim()}`);
    }
    writeText(path.join(mbDir, 'project.md'), `${parts.join('\n')}\n`);
    if (legacyBrief) fs.rmSync(path.join(mbDir, 'projectbrief.md'), { force: true });
    if (legacyProduct) fs.rmSync(path.join(mbDir, 'productContext.md'), { force: true });
  } else if (!projectExists) {
    writeText(
      path.join(mbDir, 'project.md'),
      `# ${name} — Project Overview\n\n## Goals\n- Define core project goals and success criteria.\n\n## Users\n- Define primary users.\n\n## Scope\n- In scope:\n- Out of scope (non-goals):\n`,
    );
  } else if (legacyBrief || legacyProduct) {
    console.log('WARN: Existing project.md kept untouched; review/remove legacy projectbrief.md/productContext.md manually.');
  }

  // 4. Consolidate architecture.md
  if (!archExists && (legacyPatterns || legacyTech)) {
    const parts = [
      `# ${name} — Architecture & Tech Context`,
      '',
      '> Split into `architecture/index.md` + topic files if this file exceeds 250 lines.',
    ];
    if (legacyPatterns) {
      parts.push(`\n## System Patterns\n\n${readText(path.join(mbDir, 'systemPatterns.md')).trim()}`);
    }
    if (legacyTech) {
      parts.push(`\n## Tech Context\n\n${readText(path.join(mbDir, 'techContext.md')).trim()}`);
    }
    writeText(path.join(mbDir, 'architecture.md'), `${parts.join('\n')}\n`);
    if (legacyPatterns) fs.rmSync(path.join(mbDir, 'systemPatterns.md'), { force: true });
    if (legacyTech) fs.rmSync(path.join(mbDir, 'techContext.md'), { force: true });
  } else if (!archExists) {
    writeText(
      path.join(mbDir, 'architecture.md'),
      `# ${name} — Architecture & Tech Context\n\n> Split into \`architecture/index.md\` + topic files if this file exceeds 250 lines.\n\n## Stack\n- Runtime / Language:\n- Frameworks / Libraries:\n- Storage / External Services:\n\n## Patterns & Boundaries\n- Key architectural decisions and module boundaries.\n\n## Constraints\n- Performance, security, or deployment constraints.\n`,
    );
  } else if (legacyPatterns || legacyTech) {
    console.log('WARN: Existing architecture.md kept untouched; review/remove legacy systemPatterns.md/techContext.md manually.');
  }

  // 5. Retire progress.md (already backed up)
  if (legacyProgress) {
    fs.rmSync(path.join(mbDir, 'progress.md'), { force: true });
  }

  // 6. Create any missing v2 files
  const defaults = {
    'activeContext.md': `# Active Context\n\n> Keep this file under 40 lines. Cold-start pointer only.\n\n- **Current phase:** Migrated to Memory Bank v2\n- **Active task:** None\n- **Recent change:** Migrated from v1 layout (${todayIso()})\n- **Next step:** Review \`AGENTS.md\` and run \`mb.mjs check\`.\n`,
    'decisionLog.md': `# Decision Log\n\nAppend-only ADRs. Mark superseded entries rather than deleting them.\n\n| Date | ID | Context | Decision | Alternatives Considered | Rationale | Related Task |\n|---|---|---|---|---|---|---|\n`,
    'feedback.md': `# Feedback Log\n\nAlways read at session start. Keep <= 40 rows; consolidate older rows into \`tasks/archive/feedback-archive.md\`.\n\n| Date | Type | Note | Context / Task |\n|---|---|---|---|\n`,
    'ideas.md': `# Ideas Backlog\n\nUser ideas captured verbatim via \`IDEA:\`. Permanent sequential IDs (\`I-001+\`).\n\n## Index\n\n| ID | Date | Summary | Category | Status | Related |\n|---|---|---|---|---|---|\n\n## Details\n`,
    'ISSUES.md': `# Out-of-Scope Issues\n\nAppend-only quarantine for bugs/gaps spotted outside the active task. Checked at task start and close.\n`,
    'tasks/_index.md': `# Tasks Index\n\n## Phase Summary\n\n${computeSummaryBlock([])}\n\n## Tasks\n\n| ID | Title | Phase | Status | Depends On | File |\n|---|---|---|---|---|---|\n`,
  };
  for (const [rel, content] of Object.entries(defaults)) {
    const target = path.join(mbDir, rel);
    if (!exists(target)) writeText(target, content);
  }

  // 7. Upgrade root AGENTS.md if missing or bloated legacy rule
  const templateAgents = exists(AGENTS_TEMPLATE_PATH)
    ? readText(AGENTS_TEMPLATE_PATH).replaceAll('{{PROJECT_NAME}}', name)
    : `# ${name} — Project Guide\n`;
  if (!rootAgentsExists) {
    writeText(rootAgentsPath, templateAgents);
  } else if (rootAgentsLegacy) {
    writeText(rootAgentsPath, templateAgents);
    console.log(`Replaced legacy AGENTS.md with lean v2 template. Move any custom project notes from memory-bank/v1-backup/${timestamp}/AGENTS.md into "Hard Conventions & Gotchas".`);
  }

  // 8. Sync tasks/_index.md to ensure <!-- mb:summary --> block and accurate rollups
  cmdSync([root]);

  console.log(`Migrated "${name}" to Memory Bank v2. Backup saved at memory-bank/v1-backup/${timestamp}/`);
}

function cmdSync(positional) {
  const workspaceDir = positional[0];
  if (!workspaceDir) fail('Usage: mb.mjs sync <workspaceDir>');
  const root = path.resolve(workspaceDir);
  const mbDir = path.join(root, 'memory-bank');
  const indexPath = path.join(mbDir, 'tasks', '_index.md');
  if (!exists(indexPath)) fail(`Missing ${indexPath}`);

  const raw = readText(indexPath);
  const { headerIdx, endIdx, rows, lines } = parseIndexMasterTable(raw);
  if (headerIdx === -1) fail('Malformed tasks/_index.md: master table header not found.');

  const indexedRelPaths = new Set();
  const updatedRows = rows.map((row) => {
    if (isArchivedStatus(row.status)) {
      return row;
    }
    const normalizedRel = row.file.replace(/\\/g, '/');
    indexedRelPaths.add(normalizedRel);
    const fullPath = path.join(mbDir, normalizedRel);
    if (!exists(fullPath)) return row;
    const meta = parseTaskFileMeta(fullPath);
    return {
      ...row,
      title: row.title || meta.title,
      phase: meta.phase || row.phase,
      status: meta.status || row.status,
      dependsOn: meta.dependsOn || row.dependsOn,
      file: normalizedRel,
    };
  });

  // Discover unindexed active task files outside tasks/archive/
  const unindexed = findUnindexedTaskFiles(mbDir, indexedRelPaths);
  for (const item of unindexed) {
    const meta = parseTaskFileMeta(item.full);
    updatedRows.push({
      id: meta.id || path.basename(item.full, '.md'),
      title: meta.title,
      phase: meta.phase || item.phase,
      status: meta.status || 'Not Started',
      dependsOn: meta.dependsOn || '-',
      file: item.rel,
    });
  }

  const prefixLines = lines.slice(0, headerIdx);
  const suffixLines = lines.slice(endIdx);
  const nextContent = renderIndexFile(prefixLines, updatedRows, suffixLines);
  writeText(indexPath, nextContent);

  console.log(`Synced ${updatedRows.length} row(s) in tasks/_index.md (discovered ${unindexed.length} new task file(s)).`);
}

function cmdCheck(positional, flags) {
  const workspaceDir = positional[0];
  if (!workspaceDir) fail('Usage: mb.mjs check <workspaceDir> [--task <ID>]');
  const root = path.resolve(workspaceDir);
  const targetTaskId = typeof flags.task === 'string' ? flags.task.trim() : null;
  const mbDir = path.join(root, 'memory-bank');
  if (!isDir(mbDir)) fail(`No memory-bank/ directory found at ${root}`);

  const errors = [];
  const warnings = [];
  const gitPresent = hasGitRepo(root);

  // Legacy file tolerance (soft warnings only)
  for (const lf of LEGACY_FILES) {
    if (exists(path.join(mbDir, lf))) {
      warnings.push(`Legacy file detected: memory-bank/${lf} (supported, consider consolidating).`);
    }
  }

  // Size / entry warnings
  const activeCtxPath = path.join(mbDir, 'activeContext.md');
  if (exists(activeCtxPath)) {
    const count = readText(activeCtxPath).split('\n').length;
    if (count > 40) warnings.push(`activeContext.md has ${count} lines (recommended max: 40).`);
  }
  for (const docName of ['project.md', 'architecture.md']) {
    const docPath = path.join(mbDir, docName);
    if (exists(docPath)) {
      const count = readText(docPath).split('\n').length;
      if (count > 250) warnings.push(`${docName} has ${count} lines (split into folder above 250).`);
    }
  }
  const feedbackPath = path.join(mbDir, 'feedback.md');
  if (exists(feedbackPath)) {
    const fbRows = readText(feedbackPath)
      .split('\n')
      .map(splitMarkdownRow)
      .filter((cells) => cells && !isSeparatorRow(cells) && cells[0].toLowerCase() !== 'date');
    if (fbRows.length > 40) warnings.push(`feedback.md has ${fbRows.length} entries (recommended max: 40; consolidate to archive).`);
  }

  // Duplicate ID checks in decisionLog.md, ideas.md, ISSUES.md
  const checkDupes = (label, ids) => {
    const seen = new Set();
    for (const id of ids) {
      if (seen.has(id)) errors.push(`Duplicate ID ${id} in ${label}.`);
      seen.add(id);
    }
  };

  checkDupes('decisionLog.md', parseTableIds(path.join(mbDir, 'decisionLog.md'), /^DL-\d+$/));
  checkDupes('ideas.md', parseTableIds(path.join(mbDir, 'ideas.md'), /^I-\d+$/));

  const issues = parseIssues(path.join(mbDir, 'ISSUES.md'));
  checkDupes('ISSUES.md', issues.map((i) => i.id));

  // Index & task checks
  const indexPath = path.join(mbDir, 'tasks', '_index.md');
  const statusById = new Map();
  const rowsById = new Map();
  let rows = [];

  if (exists(indexPath)) {
    const parsed = parseIndexMasterTable(readText(indexPath));
    if (parsed.headerIdx === -1) {
      errors.push('Malformed tasks/_index.md: master table header not found.');
    } else {
      rows = parsed.rows;
    }
  } else {
    warnings.push('Missing memory-bank/tasks/_index.md.');
  }

  checkDupes('tasks/_index.md', rows.map((r) => r.id));

  for (const r of rows) {
    const stLower = String(r.status ?? '').toLowerCase();
    statusById.set(r.id, stLower);
    rowsById.set(r.id, r);
    if (isArchivedStatus(stLower)) continue;

    const fullPath = path.join(mbDir, r.file.replace(/\\/g, '/'));
    if (!exists(fullPath)) {
      errors.push(`Task ${r.id} points to missing file: ${r.file}`);
      continue;
    }
    const meta = parseTaskFileMeta(fullPath);
    if (meta.status && meta.status.toLowerCase() !== stLower) {
      errors.push(`Status mismatch for ${r.id}: _index.md says "${r.status}", task file says "${meta.status}". Run mb.mjs sync.`);
    }
    if (stLower === 'done' && gitPresent) {
      const cp = (meta.gitCheckpoint || '').trim();
      const validSha = /^[0-9a-f]{7,40}$/i.test(cp) || cp.toLowerCase() === 'non-git';
      if (!validSha) {
        errors.push(`Task ${r.id} is Done without a valid Git Checkpoint SHA (or "non-git"). Found: "${cp || '-'}".`);
      }
    }
  }

  // Open blocker check
  for (const iss of issues) {
    if (!iss.status.startsWith('open') || iss.severity !== 'blocker') continue;
    const owner = iss.belongsTo;
    const ownerStatus = statusById.get(owner);
    if (targetTaskId && owner === targetTaskId) {
      errors.push(`Open blocker ${iss.id} belongs to ${targetTaskId}: ${iss.title}`);
    } else if (ownerStatus === 'done') {
      errors.push(`Task ${owner} is Done while open blocker ${iss.id} belongs to it: ${iss.title}`);
    }
  }

  // Unmet dependency check
  for (const r of rows) {
    const stLower = String(r.status ?? '').toLowerCase();
    if (isArchivedStatus(stLower)) continue;
    const shouldCheckDeps =
      stLower === 'in progress' || stLower === 'done' || (targetTaskId && r.id === targetTaskId);
    if (!shouldCheckDeps) continue;

    const deps = parseDependsList(r.dependsOn);
    for (const depId of deps) {
      const depStatus = statusById.get(depId);
      const isSatisfied =
        depStatus === 'done' ||
        isArchivedStatus(depStatus) ||
        rows.some(
          (row) =>
            isArchivedStatus(row.status) &&
            row.phase === depId.split('.')[0],
        );
      if (!isSatisfied) {
        errors.push(`Task ${r.id} has unmet dependency ${depId} (status: ${depStatus || 'missing'}).`);
      }
    }
  }

  if (targetTaskId && !rowsById.has(targetTaskId)) {
    warnings.push(`Target task ${targetTaskId} was not found in tasks/_index.md.`);
  }

  for (const w of warnings) console.log(`WARN: ${w}`);
  for (const e of errors) console.error(`FAIL: ${e}`);

  if (errors.length > 0) {
    console.error(`Check FAILED (${errors.length} error(s), ${warnings.length} warning(s)).`);
    process.exit(1);
  }
  console.log(`Check PASSED (0 errors, ${warnings.length} warning(s)).`);
}

function cmdAddIdea(positional, flags) {
  const workspaceDir = positional[0];
  const verbatimText = positional.slice(1).join(' ').trim();
  if (!workspaceDir || !verbatimText) {
    fail('Usage: mb.mjs add-idea <workspaceDir> "<verbatimText>" [--category <cat>]');
  }
  const root = path.resolve(workspaceDir);
  const ideasPath = path.join(root, 'memory-bank', 'ideas.md');
  if (!exists(ideasPath)) fail(`Missing ${ideasPath}`);

  const category = typeof flags.category === 'string' && flags.category.trim() ? flags.category.trim() : 'other';
  const raw = readText(ideasPath);
  const id = nextSequentialId(raw, 'I');
  const summaryRaw = verbatimText.replace(/^IDEA:\s*/i, '').trim();
  const summaryShort = summaryRaw.length > 72 ? `${summaryRaw.slice(0, 69).trimEnd()}...` : summaryRaw;
  const row = `| ${id} | ${todayIso()} | ${escapeCell(summaryShort)} | ${escapeCell(category)} | Captured | - |`;
  const detail = `\n### ${id}\n> "${verbatimText.replace(/\r?\n/g, ' ')}"\n`;

  const detailsMarker = '\n## Details';
  const markerIdx = raw.indexOf(detailsMarker);
  let next;
  if (markerIdx !== -1) {
    const before = raw.slice(0, markerIdx).trimEnd();
    const after = raw.slice(markerIdx).trimEnd();
    next = `${before}\n${row}\n${after}\n${detail}`;
  } else {
    next = `${raw.trimEnd()}\n${row}\n\n## Details\n${detail}`;
  }

  writeText(ideasPath, next);
  console.log(`Logged as ${id}.`);
}

function cmdAddIssue(positional, flags) {
  const workspaceDir = positional[0];
  const found = typeof flags.found === 'string' ? flags.found.trim() : '';
  const belongs = typeof flags.belongs === 'string' ? flags.belongs.trim() : 'unassigned';
  const severity = typeof flags.severity === 'string' ? flags.severity.trim().toLowerCase() : '';
  const title = typeof flags.title === 'string' ? flags.title.trim() : '';
  const desc = typeof flags.desc === 'string' ? flags.desc.trim() : '';

  if (!workspaceDir || !found || !severity || !title || !desc) {
    fail('Usage: mb.mjs add-issue <workspaceDir> --found <ID> --belongs <ID> --severity <blocker|should-fix|nice-to-have> --title "<title>" --desc "<desc>"');
  }
  if (!VALID_SEVERITIES.has(severity)) {
    fail(`Invalid severity "${severity}". Expected: blocker, should-fix, or nice-to-have.`);
  }

  const root = path.resolve(workspaceDir);
  const issuesPath = path.join(root, 'memory-bank', 'ISSUES.md');
  if (!exists(issuesPath)) fail(`Missing ${issuesPath}`);

  const raw = readText(issuesPath);
  const id = nextSequentialId(raw, 'ISSUE');
  const entry = [
    '',
    `## [${id}] ${title}`,
    `- **Found while working on:** ${found}`,
    `- **Belongs to:** ${belongs}`,
    `- **Severity:** ${severity}`,
    `- **Description:** ${desc}`,
    `- **Status:** open`,
    '',
  ].join('\n');

  writeText(issuesPath, `${raw.trimEnd()}\n${entry}`);
  console.log(`Logged as ${id}.`);
}

function cmdArchive(positional) {
  const [workspaceDir, phase] = positional;
  if (!workspaceDir || !phase) {
    fail('Usage: mb.mjs archive <workspaceDir> <phase>');
  }
  const root = path.resolve(workspaceDir);
  const mbDir = path.join(root, 'memory-bank');
  const indexPath = path.join(mbDir, 'tasks', '_index.md');
  if (!exists(indexPath)) fail(`Missing ${indexPath}`);

  const raw = readText(indexPath);
  const { headerIdx, endIdx, rows, lines } = parseIndexMasterTable(raw);
  if (headerIdx === -1) fail('Malformed tasks/_index.md: master table header not found.');

  const phaseRows = rows.filter((r) => r.phase === phase && !isArchivedStatus(r.status));
  if (phaseRows.length === 0) {
    fail(`Phase "${phase}" has no active rows to archive.`);
  }

  const incomplete = phaseRows.filter((r) => {
    const st = r.status.toLowerCase();
    return st !== 'done' && st !== 'cancelled';
  });
  if (incomplete.length > 0) {
    fail(`Cannot archive ${phase}: incomplete task(s): ${incomplete.map((r) => `${r.id} (${r.status})`).join(', ')}`);
  }

  const phaseIds = new Set(phaseRows.map((r) => r.id));
  const issues = parseIssues(path.join(mbDir, 'ISSUES.md'));
  const openBlockers = issues.filter(
    (i) => i.status.startsWith('open') && i.severity === 'blocker' && phaseIds.has(i.belongsTo),
  );
  if (openBlockers.length > 0) {
    fail(`Cannot archive ${phase}: open blocker(s): ${openBlockers.map((i) => i.id).join(', ')}`);
  }

  const srcDir = path.join(mbDir, 'tasks', phase);
  const dstDir = path.join(mbDir, 'tasks', 'archive', phase);
  if (isDir(srcDir)) {
    fs.mkdirSync(dstDir, { recursive: true });
    for (const ent of fs.readdirSync(srcDir, { withFileTypes: true })) {
      const from = path.join(srcDir, ent.name);
      const to = path.join(dstDir, ent.name);
      fs.renameSync(from, to);
    }
    fs.rmdirSync(srcDir);
  }

  const firstId = phaseRows[0].id;
  const lastId = phaseRows[phaseRows.length - 1].id;
  const rangeLabel = firstId === lastId ? firstId : `${firstId}..${lastId}`;
  const remaining = rows.filter((r) => !(r.phase === phase && !isArchivedStatus(r.status)));
  remaining.push({
    id: rangeLabel,
    title: `Archived phase ${phase}`,
    phase,
    status: 'Archived',
    dependsOn: '-',
    file: `tasks/archive/${phase}/`,
  });

  const nextContent = renderIndexFile(lines.slice(0, headerIdx), remaining, lines.slice(endIdx));
  writeText(indexPath, nextContent);
  console.log(`Archived phase ${phase} (${phaseRows.length} task(s)) -> tasks/archive/${phase}/`);
}

// ---------------------------------------------------------------------------
// Entrypoint
// ---------------------------------------------------------------------------

const [cmd, ...rest] = process.argv.slice(2);
const { positional, flags } = parseFlags(rest);

switch (cmd) {
  case 'hook-session-start':
    cmdHookSessionStart();
    break;
  case 'init':
    cmdInit(positional, flags);
    break;
  case 'migrate':
    cmdMigrate(positional, flags);
    break;
  case 'sync':
    cmdSync(positional);
    break;
  case 'check':
    cmdCheck(positional, flags);
    break;
  case 'add-idea':
    cmdAddIdea(positional, flags);
    break;
  case 'add-issue':
    cmdAddIssue(positional, flags);
    break;
  case 'archive':
    cmdArchive(positional);
    break;
  default:
    fail('Usage: mb.mjs <hook-session-start|init|migrate|sync|check|add-idea|add-issue|archive> ...');
}
