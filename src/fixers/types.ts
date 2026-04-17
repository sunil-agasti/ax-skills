export interface EditOperation {
  ruleId: string;
  line: number;
  column: number;
  endLine: number;
  endColumn: number;
  originalText: string;
  replacementText: string;
  description: string;
}

export interface FilePatch {
  filePath: string;
  edits: EditOperation[];
}

export interface FixReport {
  totalViolations: number;
  autoFixable: number;
  fixed: number;
  manualRequired: number;
  patches: FilePatch[];
  manualItems: { ruleId: string; file: string; line: number; message: string; suggestion: string }[];
  summary: string;
}
