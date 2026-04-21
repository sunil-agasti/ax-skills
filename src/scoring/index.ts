import { Violation, Severity, RuleCategory } from '../rules/types.js';
import { ProjectScore, FileScore, CategoryScore } from './types.js';
import { getRuleCategories } from '../rules/index.js';

const SEVERITY_WEIGHT: Record<Severity, number> = {
  MUST: 10,
  SHOULD: 4,
  MAY: 1,
};

export function calculateFileScore(filePath: string, violations: Violation[]): FileScore {
  const fileViolations = violations.filter((v) => v.file === filePath);
  const deductions = fileViolations.reduce((sum, v) => sum + SEVERITY_WEIGHT[v.severity], 0);

  return {
    filePath,
    score: Math.max(0, 100 - deductions),
    totalChecks: fileViolations.length > 0 ? fileViolations.length : 1,
    violations: fileViolations.length,
    mustViolations: fileViolations.filter((v) => v.severity === 'MUST').length,
    shouldViolations: fileViolations.filter((v) => v.severity === 'SHOULD').length,
    mayViolations: fileViolations.filter((v) => v.severity === 'MAY').length,
  };
}

export function calculateCategoryScores(violations: Violation[]): CategoryScore[] {
  const categories = getRuleCategories();
  const ruleToCategory: Record<string, RuleCategory> = {};

  // Build rule -> category map from rule IDs
  const prefixMap: Record<string, RuleCategory> = {
    CC: 'color-contrast',
    TYP: 'typography',
    IA: 'information-architecture',
    KF: 'keyboard-focus',
    TT: 'touch-targets',
    HD: 'headings',
    FM: 'forms-modals',
    IM: 'images-aria',
    RS: 'responsiveness',
    AR: 'aria',
    LT: 'lists-tables',
    DP: 'deprecated',
    MD: 'media',
  };

  for (const v of violations) {
    const prefix = v.ruleId.split('-')[0];
    ruleToCategory[v.ruleId] = prefixMap[prefix] ?? 'responsiveness';
  }

  return categories.map((category) => {
    const catViolations = violations.filter((v) => ruleToCategory[v.ruleId] === category);

    // Score as percentage of files without violations in this category
    const affectedFiles = new Set(catViolations.map((v) => v.file));
    const totalFilesWithContent = new Set(violations.map((v) => v.file)).size || 1;
    const cleanRatio = 1 - affectedFiles.size / totalFilesWithContent;
    const avgDeductionPerFile = affectedFiles.size > 0
      ? catViolations.reduce((sum, v) => sum + SEVERITY_WEIGHT[v.severity], 0) / affectedFiles.size
      : 0;
    const fileScore = Math.max(0, 100 - avgDeductionPerFile);
    const score = Math.round(cleanRatio * 100 + (1 - cleanRatio) * fileScore);

    return {
      category,
      score,
      totalChecks: catViolations.length > 0 ? catViolations.length : 1,
      violations: catViolations.length,
    };
  });
}

export function calculateProjectScore(
  files: string[],
  filesAnalyzed: number,
  allViolations: Violation[],
): ProjectScore {
  // File scores
  const analyzedFiles = [...new Set(allViolations.map((v) => v.file))];
  const allFiles = [...new Set([...analyzedFiles, ...files.slice(0, filesAnalyzed)])];
  const fileScores = allFiles.map((f) => calculateFileScore(f, allViolations));
  fileScores.sort((a, b) => a.score - b.score);

  // Category scores
  const categoryScores = calculateCategoryScores(allViolations);
  categoryScores.sort((a, b) => a.score - b.score);

  // Overall score: weighted average
  const overallScore =
    fileScores.length > 0
      ? Math.round(fileScores.reduce((sum, f) => sum + f.score, 0) / fileScores.length)
      : 100;

  // Top issues: group by ruleId and count
  const issueCounts = new Map<string, { severity: Severity; count: number; message: string }>();
  for (const v of allViolations) {
    const entry = issueCounts.get(v.ruleId) ?? { severity: v.severity, count: 0, message: v.message };
    entry.count++;
    issueCounts.set(v.ruleId, entry);
  }
  const topIssues = [...issueCounts.entries()]
    .map(([ruleId, data]) => ({ ruleId, ...data }))
    .sort((a, b) => {
      const sevOrder = { MUST: 0, SHOULD: 1, MAY: 2 };
      if (sevOrder[a.severity] !== sevOrder[b.severity]) return sevOrder[a.severity] - sevOrder[b.severity];
      return b.count - a.count;
    })
    .slice(0, 10);

  // Summary
  const summary = formatSummary(overallScore, fileScores, categoryScores, topIssues, allViolations.length, filesAnalyzed);

  return {
    overallScore,
    totalFiles: files.length,
    filesAnalyzed,
    totalViolations: allViolations.length,
    criticalViolations: allViolations.filter((v) => v.severity === 'MUST').length,
    fileScores,
    categoryScores,
    topIssues,
    summary,
  };
}

function formatSummary(
  overallScore: number,
  fileScores: FileScore[],
  categoryScores: CategoryScore[],
  topIssues: { ruleId: string; severity: Severity; count: number; message: string }[],
  totalViolations: number,
  filesAnalyzed: number,
): string {
  const lines: string[] = [];

  lines.push(`AX Audit Report`);
  lines.push(`===============`);
  lines.push(`Overall Score: ${overallScore}/100`);
  lines.push(`Files Analyzed: ${filesAnalyzed}`);
  lines.push(`Total Violations: ${totalViolations}`);
  lines.push('');

  lines.push('Category Breakdown:');
  for (const cat of categoryScores) {
    const name = cat.category.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    lines.push(`  ${name.padEnd(28)} ${String(cat.score).padStart(3)}/100  (${cat.violations} violations)`);
  }
  lines.push('');

  if (topIssues.length > 0) {
    lines.push('Top Issues (by severity):');
    for (const issue of topIssues) {
      lines.push(`  [${issue.severity}] ${issue.ruleId}: ${issue.count}x — ${issue.message}`);
    }
    lines.push('');
  }

  const worstFiles = fileScores.filter((f) => f.score < 100).slice(0, 5);
  if (worstFiles.length > 0) {
    lines.push('Lowest-Scoring Files:');
    for (const f of worstFiles) {
      const shortPath = f.filePath.split('/').slice(-3).join('/');
      lines.push(`  ${shortPath.padEnd(45)} ${String(f.score).padStart(3)}/100  (${f.violations} violations)`);
    }
  }

  return lines.join('\n');
}
