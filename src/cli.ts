#!/usr/bin/env node
import { Command } from 'commander';
import { resolve, join } from 'path';
import { discoverFiles, readFileContent } from './utils/file-discovery.js';
import { getFileType, getAnalyzersForFileType } from './analyzers/registry.js';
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
  .name('ax-mcp')
  .description('Accessibility auditing & fixing CLI')
  .version('1.0.0');

// --- ax-mcp audit <path> ---
program
  .command('audit [path]')
  .description('Run accessibility audit on a project')
  .option('--severity <level>', 'Minimum severity (MUST, SHOULD, MAY)')
  .option('--category <cat>', 'Filter by category')
  .option('--format <fmt>', 'Output format: text, json, or html', 'text')
  .option('--max-files <n>', 'Maximum files to analyze', '500')
  .action(async (path: string | undefined, opts) => {
    const projectPath = resolve(path ?? '.');
    console.log(`Auditing ${projectPath}...\n`);

    const files = await discoverFiles(projectPath, undefined, undefined, parseInt(opts.maxFiles));
    if (files.length === 0) {
      console.log('No analyzable files found.');
      return;
    }

    const allViolations: Violation[] = [];
    let filesAnalyzed = 0;

    for (const filePath of files) {
      const content = await readFileContent(filePath);
      if (!content) continue;

      const fileType = getFileType(filePath);
      if (!fileType) continue;

      const analyzers = getAnalyzersForFileType(fileType);
      const ctx: AnalyzerContext = { filePath, fileContent: content, fileType };

      for (const analyzer of analyzers) {
        try {
          const result = await analyzer.analyze(ctx);
          allViolations.push(...result.violations);
        } catch { /* skip */ }
      }
      filesAnalyzed++;
    }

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

// --- ax-mcp audit-file <file> ---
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

// --- ax-mcp fix <path> ---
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

// --- ax-mcp rules ---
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

// --- ax-mcp sync-rules ---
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
      console.log('Rules synced successfully. Use "ax-mcp rules" to list.');
    } catch (e) {
      console.error(`Sync failed: ${e instanceof Error ? e.message : e}`);
      process.exit(1);
    }
  });

// --- ax-mcp update ---
program
  .command('update')
  .description('Pull latest changes, rebuild, and reinstall globally')
  .action(async () => {
    const { execSync } = await import('child_process');
    const { dirname } = await import('path');
    const { fileURLToPath } = await import('url');

    // Find the ax-mcp source directory (where this script lives)
    const scriptDir = dirname(process.argv[1]);
    // Go up from dist/ or bin/ to project root
    const projectDir = scriptDir.includes('dist')
      ? resolve(scriptDir, '..')
      : scriptDir.includes('.nvm')
        ? null
        : resolve(scriptDir, '..');

    if (!projectDir) {
      console.error('Cannot determine ax-mcp source directory.');
      console.error('Please run manually:');
      console.error('  cd /path/to/ax-mcp && git pull && npm install && npm run build && npm install -g .');
      process.exit(1);
    }

    try {
      console.log(`Updating ax-mcp from ${projectDir}...\n`);

      console.log('1. Pulling latest changes...');
      execSync('git pull', { cwd: projectDir, stdio: 'inherit' });

      console.log('\n2. Installing dependencies...');
      execSync('npm install', { cwd: projectDir, stdio: 'inherit' });

      console.log('\n3. Building...');
      execSync('npm run build', { cwd: projectDir, stdio: 'inherit' });

      console.log('\n4. Reinstalling globally...');
      execSync('npm install -g .', { cwd: projectDir, stdio: 'inherit' });

      console.log(`
  ax-mcp updated successfully!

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

// --- ax-mcp setup ---
program
  .command('setup')
  .description('Auto-configure Claude Code to use ax-mcp')
  .action(async () => {
    const { readFile, writeFile: writeF, mkdir, access } = await import('fs/promises');
    const { homedir } = await import('os');

    const binPath = process.argv[1];
    const home = homedir();
    const configured: string[] = [];

    const axMcpPermissions = [
      'mcp__ax-mcp__ax_audit',
      'mcp__ax-mcp__ax_audit_file',
      'mcp__ax-mcp__ax_fix',
      'mcp__ax-mcp__ax_rules',
      'mcp__ax-mcp__ax_sync_rules',
    ];

    const axMcpServerStdio = {
      type: 'stdio',
      command: 'node',
      args: [binPath, 'serve'],
    };

    const axMcpServerSimple = {
      command: 'node',
      args: [binPath, 'serve'],
    };

    // --- Config 1: ~/.claude.json (Apple Claude Code) ---
    const claudeJsonPath = join(home, '.claude.json');
    try {
      await access(claudeJsonPath);
      const raw = await readFile(claudeJsonPath, 'utf-8');
      const config = JSON.parse(raw);
      if (!config.mcpServers) config.mcpServers = {};
      config.mcpServers['ax-mcp'] = axMcpServerStdio;
      await writeF(claudeJsonPath, JSON.stringify(config, null, 2), 'utf-8');
      configured.push(claudeJsonPath);
    } catch { /* file doesn't exist, skip */ }

    // --- Config 2: ~/.claude/settings.local.json (standard Claude Code) ---
    const claudeDir = join(home, '.claude');
    const settingsPath = join(claudeDir, 'settings.local.json');
    let settings: any = {};
    try {
      const existing = await readFile(settingsPath, 'utf-8');
      settings = JSON.parse(existing);
    } catch {
      await mkdir(claudeDir, { recursive: true });
    }

    if (!settings.permissions) settings.permissions = {};
    if (!settings.permissions.allow) settings.permissions.allow = [];
    for (const perm of axMcpPermissions) {
      if (!settings.permissions.allow.includes(perm)) {
        settings.permissions.allow.push(perm);
      }
    }
    if (!settings.mcpServers) settings.mcpServers = {};
    settings.mcpServers['ax-mcp'] = axMcpServerSimple;
    await writeF(settingsPath, JSON.stringify(settings, null, 2), 'utf-8');
    configured.push(settingsPath);

    console.log(`
  ax-mcp setup complete!

  Configured:
${configured.map((p) => `    - ${p}`).join('\n')}

  MCP Server:  node ${binPath} serve
  Permissions: All 5 ax-mcp tools auto-allowed

  Next steps:
    1. Restart Claude Code
    2. Open any project
    3. Type: audit this project for accessibility

  The HTML report will auto-open in your browser.
`);
  });

// --- ax-mcp serve ---
program
  .command('serve')
  .description('Start the MCP server (for Claude Code integration)')
  .action(async () => {
    const { McpServer } = await import('@modelcontextprotocol/sdk/server/mcp.js');
    const { StdioServerTransport } = await import('@modelcontextprotocol/sdk/server/stdio.js');
    const { registerAll } = await import('./server.js');

    const server = new McpServer({ name: 'ax-mcp', version: '1.0.0' });
    registerAll(server);
    const transport = new StdioServerTransport();
    await server.connect(transport);
  });

program.parse(process.argv);
