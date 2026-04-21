/**
 * Runtime DOM Analyzer — uses Playwright to render pages in a real browser
 * and check accessibility from the rendered DOM. Tests both light and dark mode.
 *
 * This analyzer runs alongside static analyzers. It's lazy — the browser only
 * launches when HTML files are present. Falls back gracefully if Playwright
 * is not installed.
 */

import { Analyzer, AnalyzerContext, AnalyzerResult } from '../types.js';
import { FileType, Violation } from '../../rules/types.js';
import { launchBrowser, closeBrowser, isPlaywrightAvailable } from './browser-manager.js';
import { analyzePage } from './page-analyzer.js';
import { log, logError } from '../../utils/logger.js';

export class RuntimeDomAnalyzer implements Analyzer {
  name = 'runtime-dom-analyzer';
  supportedTypes: FileType[] = ['html'];

  private launched = false;
  private available: boolean | null = null;

  async analyze(ctx: AnalyzerContext): Promise<AnalyzerResult> {
    const start = Date.now();
    const violations: Violation[] = [];

    // Check Playwright availability (cached after first check)
    if (this.available === null) {
      this.available = await isPlaywrightAvailable();
      if (!this.available) {
        log('Playwright not installed — skipping runtime DOM analysis. Run: npm install playwright');
        return { filePath: ctx.filePath, fileType: ctx.fileType, violations, analysisTimeMs: 0 };
      }
    }
    if (!this.available) {
      return { filePath: ctx.filePath, fileType: ctx.fileType, violations, analysisTimeMs: 0 };
    }

    // Launch browser on first use
    const contexts = await launchBrowser();
    if (!contexts) {
      return { filePath: ctx.filePath, fileType: ctx.fileType, violations, analysisTimeMs: 0 };
    }
    this.launched = true;

    const url = ctx.url ?? `file://${ctx.filePath}`;

    // Analyze in light mode
    try {
      const lightPage = await contexts.light.newPage();
      try {
        await lightPage.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 });
        const lightViolations = await analyzePage(lightPage, ctx.filePath, 'light');
        violations.push(...lightViolations);
      } finally {
        await lightPage.close().catch(() => {});
      }
    } catch (e) {
      logError(`Runtime analysis failed (light mode): ${ctx.filePath}`, e);
    }

    // Analyze in dark mode
    try {
      const darkPage = await contexts.dark.newPage();
      try {
        await darkPage.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 });
        const darkViolations = await analyzePage(darkPage, ctx.filePath, 'dark');
        violations.push(...darkViolations);
      } finally {
        await darkPage.close().catch(() => {});
      }
    } catch (e) {
      logError(`Runtime analysis failed (dark mode): ${ctx.filePath}`, e);
    }

    return {
      filePath: ctx.filePath,
      fileType: ctx.fileType,
      violations,
      analysisTimeMs: Date.now() - start,
    };
  }

  /** Call after all files are processed to shut down the browser. */
  async shutdown(): Promise<void> {
    if (this.launched) {
      await closeBrowser();
      this.launched = false;
    }
  }
}
