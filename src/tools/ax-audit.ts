import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { ok, err } from './helpers.js';
import { discoverFiles, readFileContent } from '../utils/file-discovery.js';
import { getFileType, getAnalyzersForFileType } from '../analyzers/registry.js';
import { calculateProjectScore } from '../scoring/index.js';
import { Violation } from '../rules/types.js';
import { AnalyzerContext } from '../analyzers/types.js';
import { log, logError } from '../utils/logger.js';
import { generateHtmlReport } from '../report/html-reporter.js';
import { writeFile } from 'fs/promises';
import { resolve } from 'path';
import { spawn } from 'child_process';

export function registerAuditTool(server: McpServer): void {
  server.tool(
    'ax_audit',
    'ALWAYS use this tool when the user asks to audit, check, scan, or review accessibility. Scans every HTML/JSX/TSX/CSS/SCSS file in the project against 47 WCAG/AA+ rules. Generates a visual HTML report (ax-report.html) that auto-opens in the browser with scores, violations per file with line numbers, and AX team checkpoint coverage. After running, ask the user if they want to fix the issues.',
    {
      projectPath: z.string().describe('Absolute path to project root directory'),
      includePatterns: z.array(z.string()).optional().describe('File glob patterns to include'),
      excludePatterns: z.array(z.string()).optional().describe('File glob patterns to exclude'),
      categories: z.array(z.string()).optional().describe('Filter to specific rule categories'),
      severityFilter: z.enum(['MUST', 'SHOULD', 'MAY']).optional().describe('Minimum severity to report'),
      maxFiles: z.number().optional().describe('Maximum files to analyze (default: 500)'),
    },
    async ({ projectPath, includePatterns, excludePatterns, categories, severityFilter, maxFiles }) => {
      try {
        log(`Starting audit of ${projectPath}`);

        const files = await discoverFiles(projectPath, includePatterns, excludePatterns, maxFiles);
        if (files.length === 0) {
          return ok({ overallScore: 100, message: 'No analyzable files found', filesAnalyzed: 0 });
        }

        const allViolations: Violation[] = [];
        let filesAnalyzed = 0;

        // Process all files in parallel (grouped in batches of 100)
        const batchSize = 100;
        for (let i = 0; i < files.length; i += batchSize) {
          const batch = files.slice(i, i + batchSize);
          const results = await Promise.all(
            batch.map(async (filePath) => {
              const content = await readFileContent(filePath);
              if (!content) return [];

              const fileType = getFileType(filePath);
              if (!fileType) return [];

              const analyzers = getAnalyzersForFileType(fileType);
              if (analyzers.length === 0) return [];

              const ctx: AnalyzerContext = { filePath, fileContent: content, fileType };

              // Run all analyzers for this file in parallel
              const analyzerResults = await Promise.all(
                analyzers.map(async (analyzer) => {
                  try {
                    return await analyzer.analyze(ctx);
                  } catch (e) {
                    logError(`Analyzer ${analyzer.name} failed on ${filePath}`, e);
                    return null;
                  }
                }),
              );

              filesAnalyzed++;
              const violations: Violation[] = [];
              for (const result of analyzerResults) {
                if (result) violations.push(...result.violations);
              }
              return violations;
            }),
          );

          for (const violations of results) {
            allViolations.push(...violations);
          }
        }

        // Apply filters
        let filtered = allViolations;
        if (categories?.length) {
          const prefixMap: Record<string, string> = {
            'color-contrast': 'CC',
            typography: 'TYP',
            'information-architecture': 'IA',
            'keyboard-focus': 'KF',
            'touch-targets': 'TT',
            headings: 'HD',
            'forms-modals': 'FM',
            'images-aria': 'IM',
            responsiveness: 'RS',
          };
          const prefixes = categories.map((c) => prefixMap[c]).filter(Boolean);
          filtered = filtered.filter((v) => prefixes.some((p) => v.ruleId.startsWith(p)));
        }
        if (severityFilter) {
          const order = { MUST: 0, SHOULD: 1, MAY: 2 };
          const minLevel = order[severityFilter];
          filtered = filtered.filter((v) => order[v.severity] <= minLevel);
        }

        const score = calculateProjectScore(files, filesAnalyzed, filtered);

        log(`Audit complete: ${score.overallScore}/100 (${filtered.length} violations in ${filesAnalyzed} files)`);

        // Auto-generate HTML report
        let reportPath = '';
        try {
          const html = generateHtmlReport(score, filtered, projectPath);
          reportPath = resolve(projectPath, 'ax-report.html');
          await writeFile(reportPath, html, 'utf-8');
          log(`HTML report saved to ${reportPath}`);

          // Auto-open in browser (detached so it doesn't block MCP)
          try {
            const openCmd = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'cmd' : 'xdg-open';
            const args = process.platform === 'win32' ? ['/c', 'start', reportPath] : [reportPath];
            const child = spawn(openCmd, args, { detached: true, stdio: 'ignore' });
            child.unref();
          } catch { /* non-fatal */ }
        } catch (e) {
          logError('Failed to generate HTML report', e);
        }

        return ok({
          overallScore: score.overallScore,
          filesAnalyzed: score.filesAnalyzed,
          totalViolations: score.totalViolations,
          criticalViolations: score.criticalViolations,
          categoryScores: score.categoryScores,
          topIssues: score.topIssues,
          reportPath,
          reportUrl: reportPath ? `file://${reportPath}` : undefined,
          summary: `Accessibility Audit Complete: ${score.overallScore}/100 (${score.totalViolations} violations, ${score.criticalViolations} critical). HTML report auto-opened in browser at ${reportPath}. Ask the user: "Would you like me to fix the accessibility issues?" If they say yes, run ax_fix with dryRun=false to apply fixes directly.`,
          topViolations: filtered.slice(0, 30).map((v) => ({
            ruleId: v.ruleId,
            severity: v.severity,
            file: v.file,
            line: v.line,
            message: v.message,
            autoFixAvailable: v.autoFixAvailable,
          })),
        });
      } catch (e) {
        logError('Audit failed', e);
        return err(`Audit failed: ${e instanceof Error ? e.message : String(e)}`);
      }
    },
  );
}
