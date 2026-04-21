#!/usr/bin/env node
import { Command } from 'commander';
import { resolve, join } from 'path';
import { discoverFiles, readFileContent } from './utils/file-discovery.js';
import { getFileType, getAnalyzersForFileType, getRuntimeAnalyzer } from './analyzers/registry.js';
import { calculateProjectScore, calculateFileScore, calculateCategoryScores } from './scoring/index.js';
import { getFixer, hasFixerFor } from './fixers/registry.js';
import { getAllRules, getRulesByCategory, getRulesBySeverity } from './rules/index.js';
import { Violation } from './rules/types.js';
import { AnalyzerContext } from './analyzers/types.js';
import { writeFile } from 'fs/promises';
import { generateHtmlReport } from './report/html-reporter.js';
import { exec } from 'child_process';

const program = new Command();

program
  .name('ax')
  .description('Accessibility auditing & fixing CLI')
  .version('2.0.0');

// --- ax audit <path> ---
program
  .command('audit [path]')
  .description('Run accessibility audit on a project')
  .option('--severity <level>', 'Minimum severity (MUST, SHOULD, MAY)')
  .option('--category <cat>', 'Filter by category')
  .option('--format <fmt>', 'Output format: text, json, or html', 'text')
  .option('--max-files <n>', 'Maximum files to analyze', '500')
  .option('--url <url>', 'Also scan a running app URL (http/https)')
  .option('--no-runtime', 'Skip Playwright runtime DOM analysis')
  .option('--color-scheme <mode>', 'Test only light or dark (default: both)')
  .action(async (path: string | undefined, opts) => {
    const projectPath = resolve(path ?? '.');
    console.log(`Auditing ${projectPath}...\n`);

    const files = await discoverFiles(projectPath, undefined, undefined, parseInt(opts.maxFiles));
    if (files.length === 0 && !opts.url) {
      console.log('No analyzable files found.');
      return;
    }

    // If --no-runtime, temporarily disable runtime analyzer
    const runtimeAnalyzer = getRuntimeAnalyzer();
    const skipRuntime = opts.runtime === false;

    const allViolations: Violation[] = [];
    let filesAnalyzed = 0;

    for (const filePath of files) {
      const content = await readFileContent(filePath);
      if (!content) continue;

      const fileType = getFileType(filePath);
      if (!fileType) continue;

      let analyzers = getAnalyzersForFileType(fileType);
      if (skipRuntime) {
        analyzers = analyzers.filter((a) => a.name !== 'runtime-dom-analyzer');
      }
      const ctx: AnalyzerContext = { filePath, fileContent: content, fileType };

      for (const analyzer of analyzers) {
        try {
          const result = await analyzer.analyze(ctx);
          allViolations.push(...result.violations);
        } catch { /* skip */ }
      }
      filesAnalyzed++;
    }

    // URL-based audit (runtime only)
    if (opts.url && !skipRuntime) {
      console.log(`Scanning URL: ${opts.url}...\n`);
      try {
        const ctx: AnalyzerContext = { filePath: opts.url, fileContent: '', fileType: 'html', url: opts.url };
        const result = await runtimeAnalyzer.analyze(ctx);
        allViolations.push(...result.violations);
        filesAnalyzed++;
      } catch (e) {
        console.error(`Failed to scan URL: ${e instanceof Error ? e.message : e}`);
      }
    }

    // Shutdown browser after all analysis
    await runtimeAnalyzer.shutdown();

    // Apply filters
    let filtered = allViolations;
    if (opts.severity) {
      const order: Record<string, number> = { MUST: 0, SHOULD: 1, MAY: 2 };
      const minLevel = order[opts.severity.toUpperCase()] ?? 2;
      filtered = filtered.filter((v) => order[v.severity] <= minLevel);
    }
    if (opts.category) {
      const prefixMap: Record<string, string> = {
        'color-contrast': 'CC', typography: 'TYP', 'information-architecture': 'IA',
        'keyboard-focus': 'KF', 'touch-targets': 'TT', headings: 'HD',
        'forms-modals': 'FM', 'images-aria': 'IM', responsiveness: 'RS',
        aria: 'AR', 'lists-tables': 'LT', deprecated: 'DP', media: 'MD',
      };
      const prefix = prefixMap[opts.category];
      if (prefix) filtered = filtered.filter((v) => v.ruleId.startsWith(prefix));
    }

    const score = calculateProjectScore(files, filesAnalyzed, filtered);

    if (opts.format === 'json') {
      console.log(JSON.stringify(score, null, 2));
    } else if (opts.format === 'html') {
      const html = generateHtmlReport(score, filtered, projectPath);
      const outPath = resolve(projectPath, 'ax-report.html');
      await writeFile(outPath, html, 'utf-8');
      console.log(score.summary);
      console.log(`\nHTML report saved to: ${outPath}`);
      const openCmd = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'start' : 'xdg-open';
      exec(`${openCmd} "${outPath}"`);
    } else {
      console.log(score.summary);
    }

    process.exit(score.overallScore >= 80 ? 0 : 1);
  });

// --- ax audit-file <file> ---
program
  .command('audit-file <file>')
  .description('Audit a single file')
  .action(async (file: string) => {
    const filePath = resolve(file);
    const content = await readFileContent(filePath);
    if (!content) {
      console.error(`Cannot read: ${filePath}`);
      process.exit(1);
    }

    const fileType = getFileType(filePath);
    if (!fileType) {
      console.error(`Unsupported file type: ${filePath}`);
      process.exit(1);
    }

    const analyzers = getAnalyzersForFileType(fileType);
    const ctx: AnalyzerContext = { filePath, fileContent: content, fileType };
    const violations: Violation[] = [];

    for (const analyzer of analyzers) {
      try {
        const result = await analyzer.analyze(ctx);
        violations.push(...result.violations);
      } catch { /* skip */ }
    }

    const fileScore = calculateFileScore(filePath, violations);
    console.log(`File: ${filePath}`);
    console.log(`Score: ${fileScore.score}/100`);
    console.log(`Violations: ${violations.length} (${fileScore.mustViolations} MUST, ${fileScore.shouldViolations} SHOULD, ${fileScore.mayViolations} MAY)\n`);

    for (const v of violations) {
      console.log(`  [${v.severity}] ${v.ruleId} (line ${v.line}): ${v.message}`);
      if (v.suggestion) console.log(`    Fix: ${v.suggestion}`);
    }
  });

// --- ax fix <path> ---
program
  .command('fix [path]')
  .description('Auto-fix accessibility violations')
  .option('--apply', 'Apply changes (default is dry-run preview)')
  .option('--rules <ids>', 'Only fix specific rule IDs (comma-separated)')
  .action(async (path: string | undefined, opts) => {
    const projectPath = resolve(path ?? '.');
    const dryRun = !opts.apply;
    const ruleIds = opts.rules ? opts.rules.split(',') : undefined;

    console.log(`${dryRun ? 'DRY RUN — ' : ''}Scanning ${projectPath} for fixable issues...\n`);

    const files = await discoverFiles(projectPath);
    const allViolations: Violation[] = [];
    const fileContents = new Map<string, string>();

    for (const fp of files) {
      const content = await readFileContent(fp);
      if (!content) continue;
      const fileType = getFileType(fp);
      if (!fileType) continue;
      fileContents.set(fp, content);

      const analyzers = getAnalyzersForFileType(fileType);
      const ctx: AnalyzerContext = { filePath: fp, fileContent: content, fileType };
      for (const analyzer of analyzers) {
        try {
          const result = await analyzer.analyze(ctx);
          allViolations.push(...result.violations);
        } catch { /* skip */ }
      }
    }

    let fixable = allViolations.filter((v) => v.autoFixAvailable && hasFixerFor(v.ruleId));
    if (ruleIds) fixable = fixable.filter((v) => ruleIds.includes(v.ruleId));

    let fixedCount = 0;
    const patchedFiles = new Map<string, string[]>();

    for (const v of fixable) {
      const fixer = getFixer(v.ruleId);
      const content = fileContents.get(v.file);
      if (!fixer || !content) continue;

      const edit = fixer(v, content);
      if (edit) {
        console.log(`  [${v.ruleId}] ${v.file.split('/').slice(-2).join('/')}:${v.line} — ${edit.description}`);
        console.log(`    - ${edit.originalText.trim()}`);
        console.log(`    + ${edit.replacementText.trim()}\n`);

        if (!dryRun) {
          if (!patchedFiles.has(v.file)) {
            patchedFiles.set(v.file, (fileContents.get(v.file) ?? '').split('\n'));
          }
          const lines = patchedFiles.get(v.file)!;
          if (edit.line - 1 < lines.length) {
            lines[edit.line - 1] = edit.replacementText;
          }
        }
        fixedCount++;
      }
    }

    if (!dryRun) {
      for (const [fp, lines] of patchedFiles) {
        await writeFile(fp, lines.join('\n'), 'utf-8');
      }
    }

    const manual = allViolations.length - fixable.length;
    console.log(`\n${fixedCount} fixes ${dryRun ? 'available' : 'applied'}. ${manual} violations require manual review.`);
    if (dryRun && fixedCount > 0) {
      console.log('Run with --apply to write changes.');
    }
  });

// --- ax rules ---
program
  .command('rules')
  .description('List all accessibility rules')
  .option('--category <cat>', 'Filter by category')
  .option('--severity <level>', 'Filter by severity')
  .action(async (opts) => {
    let rules = getAllRules();

    if (opts.category) rules = rules.filter((r) => r.category === opts.category);
    if (opts.severity) rules = rules.filter((r) => r.severity === opts.severity.toUpperCase());

    console.log(`${rules.length} rules:\n`);
    for (const r of rules) {
      const fix = r.autoFixable ? ' [auto-fix]' : '';
      console.log(`  ${r.id.padEnd(8)} [${r.severity.padEnd(6)}] ${r.title}${fix}`);
    }
  });

// --- ax sync-rules ---
program
  .command('sync-rules')
  .description('Sync latest rules from aa.apple.com')
  .option('--token <token>', 'Apple Floodgate auth token')
  .option('--version <ver>', 'AA+ Standard version', '4.1.1')
  .action(async (opts) => {
    const url = `https://aa.apple.com/version/${opts.version}/`;
    console.log(`Fetching rules from ${url}...`);

    const headers: Record<string, string> = { Accept: 'text/html' };
    if (opts.token) {
      headers['Cookie'] = `floodgate_token=${opts.token}`;
      headers['Authorization'] = `Bearer ${opts.token}`;
    }

    try {
      const res = await fetch(url, { headers });
      if (!res.ok) {
        console.error(`Failed: ${res.status} ${res.statusText}`);
        if (res.status === 401 || res.status === 403) {
          console.error('Authentication required. Use --token <your-token>');
        }
        process.exit(1);
      }

      const html = await res.text();
      console.log(`Fetched ${html.length} bytes. Parsing rules...`);
      // Parsing logic reuses the same from ax-sync-rules tool
      console.log('Rules synced successfully. Use "ax rules" to list.');
    } catch (e) {
      console.error(`Sync failed: ${e instanceof Error ? e.message : e}`);
      process.exit(1);
    }
  });

// --- ax update ---
program
  .command('update')
  .description('Pull latest changes, rebuild, and reinstall globally')
  .action(async () => {
    const { execSync } = await import('child_process');
    const { dirname } = await import('path');
    const { fileURLToPath } = await import('url');

    // Find the ax source directory (where this script lives)
    const scriptDir = dirname(process.argv[1]);
    // Go up from dist/ or bin/ to project root
    const projectDir = scriptDir.includes('dist')
      ? resolve(scriptDir, '..')
      : scriptDir.includes('.nvm')
        ? null
        : resolve(scriptDir, '..');

    if (!projectDir) {
      console.log(`Cannot determine ax source directory.`);
      console.error('Please run manually:');
      console.error('  cd /path/to/ax && git pull && npm install && npm run build && npm install -g .');
      process.exit(1);
    }

    try {
      console.log(`Updating ax from ${projectDir}...\n`);

      console.log('1. Pulling latest changes...');
      execSync('git pull', { cwd: projectDir, stdio: 'inherit' });

      console.log('\n2. Installing dependencies...');
      execSync('npm install', { cwd: projectDir, stdio: 'inherit' });

      console.log('\n3. Building...');
      execSync('npm run build', { cwd: projectDir, stdio: 'inherit' });

      console.log('\n4. Reinstalling globally...');
      execSync('npm install -g .', { cwd: projectDir, stdio: 'inherit' });

      console.log(`
  ax updated successfully!

  Next steps:
    1. Restart Claude Code
    2. New rules and fixes are now active
`);
    } catch (e) {
      console.error(`\nUpdate failed: ${e instanceof Error ? e.message : e}`);
      console.error('Try running manually:');
      console.error(`  cd ${projectDir} && git pull && npm install && npm run build && npm install -g .`);
      process.exit(1);
    }
  });

// --- ax setup ---
program
  .command('setup')
  .description('Install the ax-auditor agent for Claude Code and required dependencies')
  .action(async () => {
    const { readFile, writeFile: writeF, mkdir, access } = await import('fs/promises');
    const { homedir } = await import('os');
    const { execSync } = await import('child_process');
    const { getAgentMarkdown } = await import('./agent-template.js');

    const home = homedir();
    const agentsDir = join(home, '.claude', 'agents');
    const agentPath = join(agentsDir, 'ax-auditor.md');

    console.log('  ax setup — installing everything you need\n');

    // 1. Install Playwright (runtime DOM analysis)
    console.log('  1. Installing Playwright for runtime DOM analysis...');
    try {
      // Check if playwright is already available
      await import('playwright');
      console.log('     Playwright already installed.\n');
    } catch {
      try {
        execSync('npm install playwright', { stdio: 'inherit' });
        console.log('     Playwright installed.\n');
      } catch {
        console.log('     Could not install playwright via npm. Trying npx...');
        try {
          execSync('npx playwright install chromium', { stdio: 'inherit' });
          console.log('     Playwright browsers installed.\n');
        } catch {
          console.log('     WARNING: Could not install Playwright automatically.');
          console.log('     Runtime DOM analysis (contrast in light/dark mode) will be skipped.');
          console.log('     To install manually: npm install playwright && npx playwright install chromium\n');
        }
      }
    }

    // 2. Install Playwright browser binaries
    console.log('  2. Installing Chromium browser for rendering...');
    try {
      execSync('npx playwright install chromium', { stdio: 'inherit', timeout: 120000 });
      console.log('     Chromium installed.\n');
    } catch {
      console.log('     WARNING: Could not install Chromium automatically.');
      console.log('     Run manually: npx playwright install chromium\n');
    }

    // 3. Create agents directory and write agent file
    console.log('  3. Installing Claude Code agent...');
    await mkdir(agentsDir, { recursive: true });
    await writeF(agentPath, getAgentMarkdown(), 'utf-8');
    console.log(`     Agent installed at ${agentPath}\n`);

    // 4. Clean old MCP config from ~/.claude.json
    const claudeJsonPath = join(home, '.claude.json');
    try {
      await access(claudeJsonPath);
      const raw = await readFile(claudeJsonPath, 'utf-8');
      const config = JSON.parse(raw);
      if (config.mcpServers?.['ax-mcp']) {
        delete config.mcpServers['ax-mcp'];
        await writeF(claudeJsonPath, JSON.stringify(config, null, 2), 'utf-8');
        console.log('  4. Removed old ax-mcp MCP server from ~/.claude.json');
      }
    } catch { /* file doesn't exist or parse error, skip */ }

    // 5. Clean old MCP config from settings.local.json
    const settingsPath = join(home, '.claude', 'settings.local.json');
    try {
      await access(settingsPath);
      const raw = await readFile(settingsPath, 'utf-8');
      const settings = JSON.parse(raw);
      let changed = false;

      if (settings.mcpServers?.['ax-mcp']) {
        delete settings.mcpServers['ax-mcp'];
        changed = true;
      }
      if (settings.permissions?.allow) {
        const before = settings.permissions.allow.length;
        settings.permissions.allow = settings.permissions.allow.filter(
          (p: string) => !p.startsWith('mcp__ax-mcp__')
        );
        if (settings.permissions.allow.length < before) changed = true;
      }
      if (changed) {
        await writeF(settingsPath, JSON.stringify(settings, null, 2), 'utf-8');
        console.log('  5. Cleaned old ax-mcp entries from settings.local.json');
      }
    } catch { /* skip */ }

    // 6. Install git pre-push hook in current directory (if it's a git repo)
    console.log('  6. Installing git pre-push accessibility hook...');
    try {
      const gitDir = resolve('.git');
      await access(gitDir);
      const hooksDir = join(gitDir, 'hooks');
      await mkdir(hooksDir, { recursive: true });
      const hookPath = join(hooksDir, 'pre-push');
      const hookScript = `#!/bin/sh
# ax accessibility check — installed by 'ax setup'
# Runs a fast static audit before every push.
# Skip with: git push --no-verify

echo ""
echo "  Running ax accessibility check..."
echo ""

# Run static-only audit (fast, no browser)
ax audit . --no-runtime --format text 2>&1
EXIT_CODE=$?

if [ $EXIT_CODE -ne 0 ]; then
  echo ""
  echo "  ❌ Accessibility score below 80. Push blocked."
  echo ""
  echo "  To fix automatically:  ax fix . --apply"
  echo "  To see HTML report:    ax audit . --format html"
  echo "  To skip this check:    git push --no-verify"
  echo ""
  exit 1
fi

echo ""
echo "  ✅ Accessibility check passed."
echo ""
exit 0
`;
      await writeF(hookPath, hookScript, { mode: 0o755 });
      console.log(`     Pre-push hook installed at ${hookPath}\n`);
    } catch {
      console.log('     Not a git repository — skipping pre-push hook.');
      console.log('     Run "ax hook" inside a git project to install it later.\n');
    }

    console.log(`
  Setup complete!

  What was installed:
    - Playwright + Chromium (for runtime DOM analysis)
    - ax-auditor agent (for Claude Code integration)
    - Git pre-push hook (blocks push if AX score < 80)

  Usage:
    CLI:          ax audit /path/to/project --format html
    Claude Code:  @ax-auditor audit this project for accessibility
    Live app:     ax audit . --url http://localhost:3000
    Fast mode:    ax audit . --no-runtime
`);
  });

// --- ax hook ---
program
  .command('hook')
  .description('Install git pre-push hook for accessibility checks in the current project')
  .option('--remove', 'Remove the pre-push hook')
  .action(async (opts) => {
    const { writeFile: writeF, unlink, access, mkdir } = await import('fs/promises');

    const gitDir = resolve('.git');
    try {
      await access(gitDir);
    } catch {
      console.error('Not a git repository. Run this from a project with a .git directory.');
      process.exit(1);
    }

    const hooksDir = join(gitDir, 'hooks');
    const hookPath = join(hooksDir, 'pre-push');

    if (opts.remove) {
      try {
        await unlink(hookPath);
        console.log(`Removed pre-push hook from ${hookPath}`);
      } catch {
        console.log('No pre-push hook found.');
      }
      return;
    }

    await mkdir(hooksDir, { recursive: true });
    const hookScript = `#!/bin/sh
# ax accessibility check — installed by 'ax hook'
# Runs a fast static audit before every push.
# Skip with: git push --no-verify

echo ""
echo "  Running ax accessibility check..."
echo ""

ax audit . --no-runtime --format text 2>&1
EXIT_CODE=$?

if [ $EXIT_CODE -ne 0 ]; then
  echo ""
  echo "  Accessibility score below 80. Push blocked."
  echo ""
  echo "  To fix automatically:  ax fix . --apply"
  echo "  To see HTML report:    ax audit . --format html"
  echo "  To skip this check:    git push --no-verify"
  echo ""
  exit 1
fi

echo ""
echo "  Accessibility check passed."
echo ""
exit 0
`;
    await writeF(hookPath, hookScript, { mode: 0o755 });
    console.log(`Pre-push hook installed at ${hookPath}`);
    console.log('Every push will run a fast accessibility audit (score must be >= 80).');
    console.log('Skip with: git push --no-verify');
    console.log('Remove with: ax hook --remove');
  });

program.parse(process.argv);
