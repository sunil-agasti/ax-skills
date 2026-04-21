export type Severity = 'MUST' | 'SHOULD' | 'MAY';

export type RuleCategory =
  | 'color-contrast'
  | 'typography'
  | 'information-architecture'
  | 'keyboard-focus'
  | 'touch-targets'
  | 'headings'
  | 'forms-modals'
  | 'images-aria'
  | 'responsiveness'
  | 'aria'
  | 'lists-tables'
  | 'deprecated'
  | 'media';

export type Standard = 'WCAG-2.1' | 'WCAG-2.2' | 'AA+-v4.1.1' | 'Apple-HIG';

export type FileType = 'html' | 'jsx' | 'tsx' | 'css' | 'scss' | 'less' | 'vue' | 'angular' | 'swift';

export interface Rule {
  id: string;
  category: RuleCategory;
  severity: Severity;
  standard: Standard[];
  title: string;
  description: string;
  wcagCriteria?: string;
  applicableTo: FileType[];
  automatable: boolean;
  autoFixable: boolean;
}

export interface Violation {
  ruleId: string;
  severity: Severity;
  file: string;
  line: number;
  column: number;
  endLine?: number;
  endColumn?: number;
  message: string;
  snippet?: string;
  suggestion?: string;
  autoFixAvailable: boolean;
}

export interface FixSuggestion {
  ruleId: string;
  file: string;
  line: number;
  column: number;
  originalCode: string;
  fixedCode: string;
  description: string;
}
