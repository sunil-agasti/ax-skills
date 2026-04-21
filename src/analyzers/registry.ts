import { FileType } from '../rules/types.js';
import { Analyzer } from './types.js';
import { HtmlJsxAnalyzer } from './html-jsx-analyzer.js';
import { CssAnalyzer } from './css-analyzer.js';
import { ComponentAnalyzer } from './component-analyzer.js';
import { RuntimeDomAnalyzer } from './runtime/runtime-dom-analyzer.js';

const htmlJsxAnalyzer = new HtmlJsxAnalyzer();
const cssAnalyzer = new CssAnalyzer();
const componentAnalyzer = new ComponentAnalyzer();
const runtimeDomAnalyzer = new RuntimeDomAnalyzer();

const allAnalyzers: Analyzer[] = [htmlJsxAnalyzer, cssAnalyzer, componentAnalyzer, runtimeDomAnalyzer];

const extensionToFileType: Record<string, FileType> = {
  '.html': 'html',
  '.htm': 'html',
  '.jsx': 'jsx',
  '.tsx': 'tsx',
  '.css': 'css',
  '.scss': 'scss',
  '.less': 'less',
  '.vue': 'vue',
  '.swift': 'swift',
};

export function getFileType(filePath: string): FileType | null {
  const ext = filePath.slice(filePath.lastIndexOf('.'));
  return extensionToFileType[ext] ?? null;
}

export function getAnalyzersForFileType(fileType: FileType): Analyzer[] {
  return allAnalyzers.filter((a) => a.supportedTypes.includes(fileType));
}

export function getRuntimeAnalyzer(): RuntimeDomAnalyzer {
  return runtimeDomAnalyzer;
}
