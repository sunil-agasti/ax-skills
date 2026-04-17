import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { ok, err } from './helpers.js';
import { readFileContent } from '../utils/file-discovery.js';
import { getFileType, getAnalyzersForFileType } from '../analyzers/registry.js';
import { calculateFileScore, calculateCategoryScores } from '../scoring/index.js';
import { Violation } from '../rules/types.js';
import { AnalyzerContext } from '../analyzers/types.js';
import { logError } from '../utils/logger.js';

export function registerAuditFileTool(server: McpServer): void {
  server.tool(
    'ax_audit_file',
    'Run an accessibility audit on a single file. Returns the file AX score and detailed violations.',
    {
      filePath: z.string().describe('Absolute path to the file to audit'),
      categories: z.array(z.string()).optional().describe('Filter to specific rule categories'),
    },
    async ({ filePath, categories }) => {
      try {
        const content = await readFileContent(filePath);
        if (!content) {
          return err(`Cannot read file: ${filePath}`);
        }

        const fileType = getFileType(filePath);
        if (!fileType) {
          return err(`Unsupported file type: ${filePath}`);
        }

        const analyzers = getAnalyzersForFileType(fileType);
        if (analyzers.length === 0) {
          return ok({ score: 100, message: 'No applicable analyzers for this file type', violations: [] });
        }

        const ctx: AnalyzerContext = { filePath, fileContent: content, fileType };
        const allViolations: Violation[] = [];

        for (const analyzer of analyzers) {
          try {
            const result = await analyzer.analyze(ctx);
            allViolations.push(...result.violations);
          } catch (e) {
            logError(`Analyzer ${analyzer.name} failed`, e);
          }
        }

        // Apply category filter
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

        const fileScore = calculateFileScore(filePath, filtered);
        const categoryScores = calculateCategoryScores(filtered);

        return ok({
          fileType,
          ...fileScore,
          categoryScores: categoryScores.filter((c) => c.violations > 0),
          violations: filtered.map((v) => ({
            ruleId: v.ruleId,
            severity: v.severity,
            line: v.line,
            column: v.column,
            message: v.message,
            snippet: v.snippet,
            suggestion: v.suggestion,
            autoFixAvailable: v.autoFixAvailable,
          })),
        });
      } catch (e) {
        logError('File audit failed', e);
        return err(`Audit failed: ${e instanceof Error ? e.message : String(e)}`);
      }
    },
  );
}
