import { Violation, FileType } from '../rules/types.js';

export interface AnalyzerContext {
  filePath: string;
  fileContent: string;
  fileType: FileType;
  url?: string;
  colorScheme?: 'light' | 'dark';
}

export interface AnalyzerResult {
  filePath: string;
  fileType: FileType;
  violations: Violation[];
  analysisTimeMs: number;
}

export interface Analyzer {
  name: string;
  supportedTypes: FileType[];
  analyze(context: AnalyzerContext): Promise<AnalyzerResult>;
}
