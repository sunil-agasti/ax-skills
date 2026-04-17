import { Violation, Severity, RuleCategory } from '../rules/types.js';

export interface FileScore {
  filePath: string;
  score: number;
  totalChecks: number;
  violations: number;
  mustViolations: number;
  shouldViolations: number;
  mayViolations: number;
}

export interface CategoryScore {
  category: RuleCategory;
  score: number;
  totalChecks: number;
  violations: number;
}

export interface ProjectScore {
  overallScore: number;
  totalFiles: number;
  filesAnalyzed: number;
  totalViolations: number;
  criticalViolations: number;
  fileScores: FileScore[];
  categoryScores: CategoryScore[];
  topIssues: { ruleId: string; severity: Severity; count: number; message: string }[];
  summary: string;
}
