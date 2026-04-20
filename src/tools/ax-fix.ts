import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { ok, err } from './helpers.js';
import { discoverFiles, readFileContent } from '../utils/file-discovery.js';
import { getFileType, getAnalyzersForFileType } from '../analyzers/registry.js';
import { getFixer, hasFixerFor } from '../fixers/registry.js';
import { Violation } from '../rules/types.js';
import { FilePatch, FixReport, EditOperation } from '../fixers/types.js';
import { AnalyzerContext } from '../analyzers/types.js';
import { writeFile } from 'fs/promises';
import { log, logError } from '../utils/logger.js';
import { calculateProjectScore } from '../scoring/index.js';

export function registerFixTool(server: McpServer): void {
  server.tool(
    'ax_fix',
    'ALWAYS use this tool when the user asks to fix accessibility issues. When the user agrees to fix (says yes, apply, fix it, etc.), set dryRun=false to apply fixes directly — do NOT preview first. Only use dryRun=true if the user explicitly asks to preview. After fixing, re-run ax_audit to verify improvements and regenerate the HTML report.',
    {
      projectPath: z.string().describe('Absolute path to project root directory'),
      filePath: z.string().optional().describe('Fix a single file only'),
      ruleIds: z.array(z.string()).optional().describe('Only fix specific rule IDs'),
      dryRun: z.boolean().default(true).describe('Preview changes without applying (default: true)'),
    },
    async ({ projectPath, filePath, ruleIds, dryRun }) => {
      try {
        // Discover files
        let filesToProcess: string[];
        if (filePath) {
          filesToProcess = [filePath];
        } else {
          filesToProcess = await discoverFiles(projectPath);
        }

        // Analyze all files in parallel to find violations
        const allViolations: Violation[] = [];
        const fileContents = new Map<string, string>();

        const batchSize = 100;
        for (let i = 0; i < filesToProcess.length; i += batchSize) {
          const batch = filesToProcess.slice(i, i + batchSize);
          const results = await Promise.all(
            batch.map(async (fp) => {
              const content = await readFileContent(fp);
              if (!content) return [];
              const fileType = getFileType(fp);
              if (!fileType) return [];
              fileContents.set(fp, content);
              const analyzers = getAnalyzersForFileType(fileType);
              const ctx: AnalyzerContext = { filePath: fp, fileContent: content, fileType };
              const violations: Violation[] = [];
              for (const analyzer of analyzers) {
                try {
                  const result = await analyzer.analyze(ctx);
                  violations.push(...result.violations);
                } catch { /* skip */ }
              }
              return violations;
            }),
          );
          for (const v of results) allViolations.push(...v);
        }

        // Filter to fixable violations
        let fixable = allViolations.filter((v) => v.autoFixAvailable && hasFixerFor(v.ruleId));
        if (ruleIds?.length) {
          fixable = fixable.filter((v) => ruleIds.includes(v.ruleId));
        }

        // Generate fixes
        const patchMap = new Map<string, EditOperation[]>();
        const manualItems: FixReport['manualItems'] = [];
        let fixedCount = 0;

        for (const v of fixable) {
          const fixer = getFixer(v.ruleId);
          const content = fileContents.get(v.file);
          if (!fixer || !content) continue;

          const edit = fixer(v, content);
          if (edit) {
            const edits = patchMap.get(v.file) ?? [];
            edits.push(edit);
            patchMap.set(v.file, edits);
            fixedCount++;
          }
        }

        // Collect manual items
        const nonFixable = allViolations.filter((v) => !v.autoFixAvailable || !hasFixerFor(v.ruleId));
        for (const v of nonFixable) {
          manualItems.push({
            ruleId: v.ruleId,
            file: v.file,
            line: v.line,
            message: v.message,
            suggestion: v.suggestion ?? 'Manual review required',
          });
        }

        // Build patches (sorted bottom-up per file)
        const patches: FilePatch[] = [];
        for (const [fp, edits] of patchMap) {
          edits.sort((a, b) => b.line - a.line || b.column - a.column);
          patches.push({ filePath: fp, edits });
        }

        // Apply if not dry run
        if (!dryRun) {
          for (const patch of patches) {
            const content = fileContents.get(patch.filePath);
            if (!content) continue;

            const lines = content.split('\n');
            for (const edit of patch.edits) {
              if (edit.line - 1 < lines.length) {
                lines[edit.line - 1] = edit.replacementText;
              }
            }
            await writeFile(patch.filePath, lines.join('\n'), 'utf-8');
          }
          log(`Applied ${fixedCount} fixes across ${patches.length} files`);
        }

        // When applying (not dry-run), return compact response with before/after score
        if (!dryRun) {
          const beforeScore = calculateProjectScore(filesToProcess, filesToProcess.length, allViolations);
          const remainingViolations = allViolations.filter((v) => {
            if (!v.autoFixAvailable || !hasFixerFor(v.ruleId)) return true;
            if (ruleIds?.length && !ruleIds.includes(v.ruleId)) return true;
            return !getFixer(v.ruleId);
          });
          const afterScore = calculateProjectScore(filesToProcess, filesToProcess.length, remainingViolations);

          // Compact diff: group by file, show before/after for each change
          const compactDiff = patches.map((p) => {
            const shortPath = p.filePath.split('/').slice(-2).join('/');
            const changes = p.edits.map((e) =>
              `  L${e.line} [${e.ruleId}] ${e.description}\n    - ${e.originalText.trim()}\n    + ${e.replacementText.trim()}`
            ).join('\n');
            return `${shortPath}:\n${changes}`;
          }).join('\n\n');

          return ok({
            fixed: fixedCount,
            filesModified: patches.length,
            manualRequired: manualItems.length,
            scoreBefore: beforeScore.overallScore,
            scoreAfter: afterScore.overallScore,
            scoreImprovement: afterScore.overallScore - beforeScore.overallScore,
            changes: compactDiff,
            summary: `${fixedCount} fixes applied across ${patches.length} files. Score: ${beforeScore.overallScore}/100 → ${afterScore.overallScore}/100 (+${afterScore.overallScore - beforeScore.overallScore}). ${manualItems.length} violations remain for manual review.`,
          });
        }

        // Dry-run: return full diff preview
        const diffPreview = patches
          .map((p) => {
            const shortPath = p.filePath.split('/').slice(-3).join('/');
            const editsText = p.edits
              .map(
                (e) =>
                  `  [${e.ruleId}] Line ${e.line}: ${e.description}\n  - ${e.originalText.trim()}\n  + ${e.replacementText.trim()}`,
              )
              .join('\n\n');
            return `--- ${shortPath}\n${editsText}`;
          })
          .join('\n\n');

        return ok({
          totalViolations: allViolations.length,
          autoFixable: fixable.length,
          fixed: fixedCount,
          manualRequired: manualItems.length,
          patches,
          manualItems: manualItems.slice(0, 20),
          summary: `DRY RUN — ${fixedCount} fixes ready to apply across ${patches.length} files. ${manualItems.length} violations require manual review.`,
          diffPreview,
        });
      } catch (e) {
        logError('Fix failed', e);
        return err(`Fix failed: ${e instanceof Error ? e.message : String(e)}`);
      }
    },
  );
}
