import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PLUGIN_ROOT = path.resolve(__dirname, '..');
const MB_SCRIPT = path.join(PLUGIN_ROOT, 'scripts', 'mb.mjs');

function makeTempDir(prefix = 'mb-test-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function runMb(args, opts = {}) {
  return spawnSync(process.execPath, [MB_SCRIPT, ...args], {
    encoding: 'utf8',
    ...opts,
  });
}

function runHook(payload, envOverrides = {}) {
  const res = runMb(['hook-session-start'], {
    cwd: PLUGIN_ROOT,
    input: JSON.stringify(payload),
    env: { ...process.env, ...envOverrides },
  });
  assert.equal(res.status, 0, `hook exited ${res.status}: ${res.stderr}`);
  return JSON.parse(res.stdout);
}

function initGitRepo(dir) {
  execFileSync('git', ['init'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.email', 'ci@example.com'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.name', 'CI Tester'], { cwd: dir, stdio: 'ignore' });
}

test('static plugin validation and privacy hygiene', () => {
  const pluginJson = JSON.parse(fs.readFileSync(path.join(PLUGIN_ROOT, 'plugin.json'), 'utf8'));
  const hooksJson = JSON.parse(fs.readFileSync(path.join(PLUGIN_ROOT, 'hooks.json'), 'utf8'));
  assert.equal(pluginJson.name, 'memory-bank');
  assert.ok(fs.existsSync(path.join(PLUGIN_ROOT, pluginJson.logo)), 'logo file must exist');
  assert.ok(Array.isArray(hooksJson['memory-bank-session-start']?.SessionStart));

  const rulesBuf = fs.readFileSync(path.join(PLUGIN_ROOT, 'rules', 'AGENTS.md'));
  const rulesTxt = rulesBuf.toString('utf8');
  assert.ok(rulesBuf.length <= 4500, `rules/AGENTS.md is ${rulesBuf.length} bytes (> 4500)`);
  assert.ok(!rulesTxt.includes('```mermaid'), 'rules/AGENTS.md must not contain Mermaid');
  assert.ok(!rulesTxt.startsWith('---'), 'rules/AGENTS.md must not contain YAML frontmatter');

  for (const skillDir of ['mb-init', 'mb-plan', 'mb-close']) {
    const skillText = fs.readFileSync(path.join(PLUGIN_ROOT, 'skills', skillDir, 'SKILL.md'), 'utf8');
    const nameMatch = skillText.match(/^name:\s*(\S+)/m);
    assert.ok(nameMatch, `missing name frontmatter in ${skillDir}`);
    assert.equal(nameMatch[1], skillDir, `skill name must match directory ${skillDir}`);
    assert.ok(/^description:/m.test(skillText), `missing description frontmatter in ${skillDir}`);
  }

  // Ensure no hardcoded personal machine paths leak into the repo
  const textExts = new Set(['.md', '.json', '.mjs', '.js', '.yml', '.yaml']);
  const personalPathRe = /(?:Users[\\/]+Koorosh|Koorosh[\\/]+\.gemini)/i;
  const walk = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (ent.name === '.git' || ent.name === 'node_modules') continue;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (textExts.has(path.extname(ent.name)) && full !== __filename) {
        const txt = fs.readFileSync(full, 'utf8');
        assert.ok(!personalPathRe.test(txt), `personal path found in ${full}`);
      }
    }
  };
  walk(PLUGIN_ROOT);
});

test('hook-session-start fast-exits {} without memory-bank or strictGlobal', () => {
  const dir = makeTempDir('mb-nomb-');
  const fakeCfg = path.join(dir, 'missing-config.json');
  try {
    const out = runHook({ workspacePaths: [dir], cwd: dir }, { MB_CONFIG_PATH: fakeCfg });
    assert.deepEqual(out, {});
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('hook-session-start injects Strict Global Mode when opted in via config', () => {
  const dir = makeTempDir('mb-strict-');
  const cfgPath = path.join(dir, 'memory-bank.json');
  fs.writeFileSync(cfgPath, JSON.stringify({ strictGlobal: true }), 'utf8');
  try {
    const out = runHook({ workspacePaths: [dir], cwd: dir }, { MB_CONFIG_PATH: cfgPath });
    assert.deepEqual(Object.keys(out), ['injectSteps']);
    const msg = out.injectSteps[0].systemMessage.systemMessage;
    assert.ok(msg.includes('Strict Global Mode active'));
    assert.ok(msg.includes('CLI: node "'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('full lifecycle works with spaces in path (init, sync, idea, issue, check, hook, archive)', () => {
  const root = makeTempDir('mb spaces ');
  const workspace = path.join(root, 'My Test App');
  const cfgPath = path.join(root, 'no-strict.json');
  fs.mkdirSync(workspace, { recursive: true });
  try {
    initGitRepo(workspace);

    // init
    const initRes = runMb(['init', workspace, '--name', 'My Test App']);
    assert.equal(initRes.status, 0, initRes.stderr);
    for (const rel of [
      'AGENTS.md',
      'memory-bank/project.md',
      'memory-bank/architecture.md',
      'memory-bank/activeContext.md',
      'memory-bank/decisionLog.md',
      'memory-bank/feedback.md',
      'memory-bank/ideas.md',
      'memory-bank/ISSUES.md',
      'memory-bank/tasks/_index.md',
    ]) {
      assert.ok(fs.existsSync(path.join(workspace, rel)), `missing ${rel}`);
    }
    const agentsLines = fs.readFileSync(path.join(workspace, 'AGENTS.md'), 'utf8').split('\n').length;
    assert.ok(agentsLines <= 120, `project AGENTS.md should be <= 120 lines, got ${agentsLines}`);

    // non-destructive second init
    const projectPath = path.join(workspace, 'memory-bank', 'project.md');
    fs.writeFileSync(projectPath, '# Custom Project Content\n', 'utf8');
    assert.equal(runMb(['init', workspace, '--name', 'My Test App']).status, 0);
    assert.equal(fs.readFileSync(projectPath, 'utf8'), '# Custom Project Content\n');

    // sync discovers task and updates phase summary
    const task1 = path.join(workspace, 'memory-bank', 'tasks', 'E1', 'E1.F1.T1-first.md');
    fs.mkdirSync(path.dirname(task1), { recursive: true });
    fs.writeFileSync(
      task1,
      '# [E1.F1.T1] First task\n\n- **Status:** In Progress\n- **Phase:** E1\n- **Tier:** S\n- **Depends on:** -\n- **Git Checkpoint:** -\n',
      'utf8',
    );
    assert.equal(runMb(['sync', workspace]).status, 0);
    const idx1 = fs.readFileSync(path.join(workspace, 'memory-bank', 'tasks', '_index.md'), 'utf8');
    assert.ok(idx1.includes('| E1 | 0 | 1 | 0 | 0 | 0 | 1 | Active |'));

    // add-idea sequential IDs + pipe escaping
    const idea1 = runMb(['add-idea', workspace, 'Dark mode | high contrast', '--category', 'ux']);
    assert.equal(idea1.status, 0, idea1.stderr);
    assert.ok(idea1.stdout.includes('Logged as I-001.'));
    const idea2 = runMb(['add-idea', workspace, 'Second idea']);
    assert.equal(idea2.status, 0, idea2.stderr);
    assert.ok(idea2.stdout.includes('Logged as I-002.'));
    const ideasTxt = fs.readFileSync(path.join(workspace, 'memory-bank', 'ideas.md'), 'utf8');
    assert.ok(ideasTxt.includes('Dark mode \\| high contrast'));
    assert.ok(ideasTxt.includes('### I-001') && ideasTxt.includes('### I-002'));

    // add-issue blocker causes check --task to fail (exit 1)
    const iss1 = runMb([
      'add-issue', workspace,
      '--found', 'E1.F1.T1',
      '--belongs', 'E1.F1.T1',
      '--severity', 'blocker',
      '--title', 'Auth leak',
      '--desc', 'Out of scope bug',
    ]);
    assert.equal(iss1.status, 0, iss1.stderr);
    assert.ok(iss1.stdout.includes('Logged as ISSUE-001.'));
    const checkBlocked = runMb(['check', workspace, '--task', 'E1.F1.T1']);
    assert.equal(checkBlocked.status, 1);
    assert.ok(checkBlocked.stderr.includes('ISSUE-001'));

    // hook injects CLI path, active task, blocker, feedback.md, and Git Drift
    const hookOut = runHook({ workspacePaths: [workspace], cwd: workspace }, { MB_CONFIG_PATH: cfgPath });
    assert.deepEqual(Object.keys(hookOut), ['injectSteps']);
    const msg = hookOut.injectSteps[0].systemMessage.systemMessage;
    assert.ok(msg.includes('CLI: node "'));
    assert.ok(msg.includes('E1.F1.T1'));
    assert.ok(msg.includes('ISSUE-001'));
    assert.ok(msg.includes('feedback.md'));
    assert.ok(msg.includes('Git Drift'));

    // unmet dependency gate
    const task2 = path.join(workspace, 'memory-bank', 'tasks', 'E1', 'E1.F1.T2-second.md');
    fs.writeFileSync(
      task2,
      '# [E1.F1.T2] Second task\n\n- **Status:** In Progress\n- **Phase:** E1\n- **Tier:** S\n- **Depends on:** E1.F1.T1\n- **Git Checkpoint:** -\n',
      'utf8',
    );
    assert.equal(runMb(['sync', workspace]).status, 0);
    const checkDep = runMb(['check', workspace, '--task', 'E1.F1.T2']);
    assert.equal(checkDep.status, 1);
    assert.ok(checkDep.stderr.includes('unmet dependency E1.F1.T1'));

    // resolve blocker, commit, mark Done without SHA -> fail, then with SHA -> pass
    const issuesPath = path.join(workspace, 'memory-bank', 'ISSUES.md');
    fs.writeFileSync(issuesPath, fs.readFileSync(issuesPath, 'utf8').replace('Status:** open', 'Status:** resolved'), 'utf8');
    fs.writeFileSync(task1, fs.readFileSync(task1, 'utf8').replace('In Progress', 'Done'), 'utf8');
    assert.equal(runMb(['sync', workspace]).status, 0);
    const checkNoSha = runMb(['check', workspace]);
    assert.equal(checkNoSha.status, 1);
    assert.ok(checkNoSha.stderr.includes('Git Checkpoint'));

    execFileSync('git', ['add', '.'], { cwd: workspace, stdio: 'ignore' });
    execFileSync('git', ['commit', '-m', '[E1.F1.T1] First task'], { cwd: workspace, stdio: 'ignore' });
    const sha = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: workspace, encoding: 'utf8' }).trim();
    fs.writeFileSync(task1, fs.readFileSync(task1, 'utf8').replace('**Git Checkpoint:** -', `**Git Checkpoint:** ${sha}`), 'utf8');
    fs.writeFileSync(
      task2,
      fs.readFileSync(task2, 'utf8').replace('In Progress', 'Done').replace('**Git Checkpoint:** -', `**Git Checkpoint:** ${sha}`),
      'utf8',
    );
    assert.equal(runMb(['sync', workspace]).status, 0);
    const checkPass = runMb(['check', workspace]);
    assert.equal(checkPass.status, 0, checkPass.stderr);

    // archive phase E1
    const archRes = runMb(['archive', workspace, 'E1']);
    assert.equal(archRes.status, 0, archRes.stderr);
    assert.ok(fs.existsSync(path.join(workspace, 'memory-bank', 'tasks', 'archive', 'E1', 'E1.F1.T1-first.md')));
    assert.ok(!fs.existsSync(path.join(workspace, 'memory-bank', 'tasks', 'E1')));
    assert.equal(runMb(['check', workspace]).status, 0);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('migrate --dry-run and lossless v1 -> v2 upgrade', () => {
  const dir = makeTempDir('mb-migrate-');
  const mbDir = path.join(dir, 'memory-bank');
  try {
    fs.mkdirSync(path.join(mbDir, 'tasks', 'E1'), { recursive: true });
    fs.writeFileSync(
      path.join(dir, 'AGENTS.md'),
      "# Antigravity's Memory Bank (Scalable Edition)\nI am Antigravity, my memory resets completely between sessions.\n",
      'utf8',
    );
    fs.writeFileSync(path.join(mbDir, 'projectbrief.md'), 'Brief verbatim.', 'utf8');
    fs.writeFileSync(path.join(mbDir, 'productContext.md'), 'Product verbatim.', 'utf8');
    fs.writeFileSync(path.join(mbDir, 'systemPatterns.md'), 'Patterns verbatim.', 'utf8');
    fs.writeFileSync(path.join(mbDir, 'techContext.md'), 'Tech verbatim.', 'utf8');
    fs.writeFileSync(path.join(mbDir, 'progress.md'), 'Old progress.', 'utf8');
    fs.writeFileSync(path.join(mbDir, 'activeContext.md'), '# Active Context\nReady.\n', 'utf8');
    fs.writeFileSync(path.join(mbDir, 'feedback.md'), '# Feedback\n| Date | Type | Note | Context |\n|---|---|---|---|\n', 'utf8');
    fs.writeFileSync(path.join(mbDir, 'decisionLog.md'), '# Decisions\n| Date | ID | Context | Decision | Alternatives | Rationale | Related |\n|---|---|---|---|---|---|---|\n', 'utf8');
    fs.writeFileSync(path.join(mbDir, 'ideas.md'), '# Ideas\n## Index\n| ID | Date | Summary | Category | Status | Related |\n|---|---|---|---|---|---|\n## Details\n', 'utf8');
    fs.writeFileSync(path.join(mbDir, 'ISSUES.md'), '# Issues\n', 'utf8');
    fs.writeFileSync(path.join(mbDir, 'tasks', 'E1', 'E1.F1.T1-old.md'), '# [E1.F1.T1] Old task\n\n- **Status:** In Progress\n- **Phase:** E1\n- **Depends on:** -\n', 'utf8');
    fs.writeFileSync(path.join(mbDir, 'tasks', '_index.md'), '| ID | Title | Phase | Status | Depends On | File |\n|---|---|---|---|---|---|\n| E1.F1.T1 | Old task | E1 | In Progress | - | tasks/E1/E1.F1.T1-old.md |\n', 'utf8');

    const dry = runMb(['migrate', dir, '--name', 'LegacyApp', '--dry-run']);
    assert.equal(dry.status, 0, dry.stderr);
    assert.ok(fs.existsSync(path.join(mbDir, 'projectbrief.md')));
    assert.ok(!fs.existsSync(path.join(mbDir, 'project.md')));

    const mig = runMb(['migrate', dir, '--name', 'LegacyApp']);
    assert.equal(mig.status, 0, mig.stderr);
    const proj = fs.readFileSync(path.join(mbDir, 'project.md'), 'utf8');
    const arch = fs.readFileSync(path.join(mbDir, 'architecture.md'), 'utf8');
    assert.ok(proj.includes('Brief verbatim.') && proj.includes('Product verbatim.'));
    assert.ok(arch.includes('Patterns verbatim.') && arch.includes('Tech verbatim.'));
    for (const oldFile of ['projectbrief.md', 'productContext.md', 'systemPatterns.md', 'techContext.md', 'progress.md']) {
      assert.ok(!fs.existsSync(path.join(mbDir, oldFile)), `${oldFile} should be removed`);
    }
    const backupDirs = fs.readdirSync(path.join(mbDir, 'v1-backup'));
    assert.equal(backupDirs.length, 1);
    assert.ok(fs.existsSync(path.join(mbDir, 'v1-backup', backupDirs[0], 'AGENTS.md')));

    const check = runMb(['check', dir]);
    assert.equal(check.status, 0, check.stderr);
    assert.ok(check.stdout.includes('Check PASSED (0 errors, 0 warning(s)).'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
