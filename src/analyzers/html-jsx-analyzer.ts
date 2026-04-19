import * as parser from '@babel/parser';
import { walkAst } from '../utils/ast-helpers.js';
import { Analyzer, AnalyzerContext, AnalyzerResult } from './types.js';
import { Violation, FileType } from '../rules/types.js';

export class HtmlJsxAnalyzer implements Analyzer {
  name = 'html-jsx-analyzer';
  supportedTypes: FileType[] = ['html', 'jsx', 'tsx'];

  async analyze(ctx: AnalyzerContext): Promise<AnalyzerResult> {
    const start = Date.now();
    let violations: Violation[];

    if (ctx.fileType === 'html') {
      violations = this.analyzeHtml(ctx);
    } else {
      violations = this.analyzeJsx(ctx);
    }

    return {
      filePath: ctx.filePath,
      fileType: ctx.fileType,
      violations,
      analysisTimeMs: Date.now() - start,
    };
  }

  // --- HTML analysis using regex ---

  private analyzeHtml(ctx: AnalyzerContext): Violation[] {
    const violations: Violation[] = [];
    const lines = ctx.fileContent.split('\n');

    this.checkImgAltHtml(lines, ctx, violations);
    this.checkHeadingOrderHtml(lines, ctx, violations);
    this.checkLinksHtml(lines, ctx, violations);
    this.checkFormLabelsHtml(lines, ctx, violations);
    this.checkDialogHeadingsHtml(ctx, violations);
    this.checkUnderlinedNonLinksHtml(lines, ctx, violations);
    this.checkOrientationLockHtml(lines, ctx, violations);
    this.checkSkipLinkHtml(ctx, violations);
    this.checkKeyboardHandlersHtml(lines, ctx, violations);
    this.checkPageTitleHtml(ctx, violations);
    this.checkTargetBlankHtml(lines, ctx, violations);
    this.checkAriaRequiredHtml(lines, ctx, violations);
    this.checkLangAttributeHtml(ctx, violations);
    this.checkLandmarksHtml(ctx, violations);
    this.checkDuplicateIdsHtml(lines, ctx, violations);

    return violations;
  }

  private checkImgAltHtml(lines: string[], ctx: AnalyzerContext, violations: Violation[]): void {
    const imgPattern = /<img\s[^>]*>/gi;
    for (let i = 0; i < lines.length; i++) {
      let match;
      while ((match = imgPattern.exec(lines[i])) !== null) {
        const tag = match[0];
        if (!tag.match(/\balt\s*=/i) && !tag.match(/\baria-label\s*=/i) && !tag.match(/\baria-labelledby\s*=/i)) {
          violations.push({
            ruleId: 'IM-001',
            severity: 'MUST',
            file: ctx.filePath,
            line: i + 1,
            column: match.index,
            message: '<img> missing alt attribute',
            suggestion: 'Add alt="description" or alt="" for decorative images',
            autoFixAvailable: true,
          });
        }
      }
    }
  }

  private checkHeadingOrderHtml(lines: string[], ctx: AnalyzerContext, violations: Violation[]): void {
    const headings: { level: number; line: number }[] = [];
    for (let i = 0; i < lines.length; i++) {
      const match = lines[i].match(/<h([1-6])\b/i);
      if (match) headings.push({ level: parseInt(match[1]), line: i + 1 });
    }
    this.validateHeadingSequence(headings, ctx, violations);
  }

  private checkLinksHtml(lines: string[], ctx: AnalyzerContext, violations: Violation[]): void {
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.match(/<a\s/i) && line.match(/text-decoration\s*:\s*none/i)) {
        violations.push({
          ruleId: 'CC-004',
          severity: 'MUST',
          file: ctx.filePath,
          line: i + 1,
          column: 0,
          message: 'Link removes underline — may rely on color alone to convey interactivity',
          suggestion: 'Ensure links are distinguishable by non-color cues',
          autoFixAvailable: true,
        });
      }
    }
  }

  private checkFormLabelsHtml(lines: string[], ctx: AnalyzerContext, violations: Violation[]): void {
    const content = lines.join('\n');
    const inputPattern = /<(input|select|textarea)\s[^>]*>/gi;
    let match;
    while ((match = inputPattern.exec(content)) !== null) {
      const tag = match[0];
      const tagName = match[1];
      const typeMatch = tag.match(/type\s*=\s*["'](\w+)["']/i);
      const type = typeMatch ? typeMatch[1] : '';
      if (['hidden', 'submit', 'button'].includes(type)) continue;

      const hasAriaLabel = /\baria-label\s*=/i.test(tag);
      const hasAriaLabelledBy = /\baria-labelledby\s*=/i.test(tag);
      const idMatch = tag.match(/\bid\s*=\s*["']([^"']+)["']/i);
      const hasLabelFor = idMatch ? new RegExp(`<label[^>]+for\\s*=\\s*["']${idMatch[1]}["']`, 'i').test(content) : false;

      if (!hasAriaLabel && !hasAriaLabelledBy && !hasLabelFor) {
        const lineNum = content.slice(0, match.index).split('\n').length;
        violations.push({
          ruleId: 'FM-001',
          severity: 'MUST',
          file: ctx.filePath,
          line: lineNum,
          column: 0,
          message: `Form <${tagName}> missing associated label`,
          suggestion: 'Add a <label for="..."> or aria-label attribute',
          autoFixAvailable: true,
        });
      }
    }
  }

  private checkDialogHeadingsHtml(ctx: AnalyzerContext, violations: Violation[]): void {
    const content = ctx.fileContent;
    const dialogPattern = /<(?:dialog|[^>]+role\s*=\s*["'](?:dialog|alertdialog)["'])[^>]*>([\s\S]*?)<\/(?:dialog|div|section)>/gi;
    let match;
    while ((match = dialogPattern.exec(content)) !== null) {
      const dialogContent = match[1];
      if (/<h1\b/i.test(dialogContent)) {
        const lineNum = content.slice(0, match.index).split('\n').length;
        violations.push({
          ruleId: 'HD-003',
          severity: 'SHOULD',
          file: ctx.filePath,
          line: lineNum,
          column: 0,
          message: 'Dialog/modal contains <h1> — modal headings should start at <h2>',
          suggestion: 'Change <h1> to <h2> inside modals/dialogs',
          autoFixAvailable: true,
        });
      }
    }
  }

  private checkUnderlinedNonLinksHtml(lines: string[], ctx: AnalyzerContext, violations: Violation[]): void {
    for (let i = 0; i < lines.length; i++) {
      if (/<u\b/i.test(lines[i]) && !/<a\b/i.test(lines[i])) {
        violations.push({
          ruleId: 'TYP-001',
          severity: 'MUST',
          file: ctx.filePath,
          line: i + 1,
          column: 0,
          message: '<u> tag used for non-interactive text',
          suggestion: 'Remove <u> or replace with <span> — underlines should indicate links',
          autoFixAvailable: true,
        });
      }
    }
  }

  private checkOrientationLockHtml(lines: string[], ctx: AnalyzerContext, violations: Violation[]): void {
    for (let i = 0; i < lines.length; i++) {
      if (/<meta\s[^>]*name\s*=\s*["']viewport["'][^>]*/i.test(lines[i]) && /orientation/i.test(lines[i])) {
        violations.push({
          ruleId: 'IA-006',
          severity: 'MUST',
          file: ctx.filePath,
          line: i + 1,
          column: 0,
          message: 'Viewport meta tag restricts orientation',
          suggestion: 'Remove orientation restriction from viewport meta tag',
          autoFixAvailable: true,
        });
      }
    }
  }

  private checkSkipLinkHtml(ctx: AnalyzerContext, violations: Violation[]): void {
    const content = ctx.fileContent;
    const hasMain = /<main\b/i.test(content) || /role\s*=\s*["']main["']/i.test(content);
    const hasSkipLink = /href\s*=\s*["']#(main|main-content|content)["']/i.test(content) ||
      /class\s*=\s*["'][^"']*(skip-link|skip-nav)[^"']*["']/i.test(content);

    const isLayout = ctx.filePath.includes('layout') || ctx.filePath.includes('Layout') || ctx.filePath.includes('index.html');

    if (hasMain && !hasSkipLink && isLayout) {
      violations.push({
        ruleId: 'KF-006',
        severity: 'MUST',
        file: ctx.filePath,
        line: 1,
        column: 0,
        message: 'No skip-to-content link found',
        suggestion: 'Add <a href="#main-content" class="skip-link">Skip to content</a> at top of body',
        autoFixAvailable: true,
      });
    }
  }

  private checkKeyboardHandlersHtml(lines: string[], ctx: AnalyzerContext, violations: Violation[]): void {
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (/\bonclick\s*=/i.test(line)) {
        const tagMatch = line.match(/<(\w+)\s/);
        const tag = tagMatch ? tagMatch[1].toLowerCase() : '';
        const isInteractive = ['a', 'button', 'input', 'select', 'textarea', 'summary'].includes(tag);
        if (!isInteractive && !/\bonkeydown\s*=/i.test(line) && !/\bonkeyup\s*=/i.test(line)) {
          violations.push({
            ruleId: 'KF-001',
            severity: 'MUST',
            file: ctx.filePath,
            line: i + 1,
            column: 0,
            message: `Non-interactive <${tag || 'element'}> has onclick without keyboard handler`,
            suggestion: 'Add onkeydown handler and tabindex="0", or use a <button>',
            autoFixAvailable: true,
          });
        }
      }
    }
  }

  // --- JSX/TSX analysis using Babel AST ---

  private checkPageTitleHtml(ctx: AnalyzerContext, violations: Violation[]): void {
    const content = ctx.fileContent;
    const titleMatch = content.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
    const isPage = ctx.filePath.includes('index.html') || ctx.filePath.includes('.html');

    if (!isPage) return;

    if (!titleMatch) {
      violations.push({
        ruleId: 'IA-009', severity: 'SHOULD', file: ctx.filePath, line: 1, column: 0,
        message: 'HTML page missing <title> element',
        suggestion: 'Add a descriptive <title>Page Name — App Name</title> in <head>',
        autoFixAvailable: false,
      });
    } else {
      const titleText = titleMatch[1].trim();
      const genericTitles = ['untitled', 'home', 'page', 'document', 'title'];
      if (!titleText || genericTitles.includes(titleText.toLowerCase()) || titleText.length < 3) {
        const lineNum = content.slice(0, titleMatch.index).split('\n').length;
        violations.push({
          ruleId: 'IA-009', severity: 'SHOULD', file: ctx.filePath, line: lineNum, column: 0,
          message: `Page title "${titleText}" is too generic or empty`,
          suggestion: 'Use a descriptive title following pattern: Page Name — App Name',
          autoFixAvailable: false,
        });
      }
    }
  }

  private checkTargetBlankHtml(lines: string[], ctx: AnalyzerContext, violations: Violation[]): void {
    const linkPattern = /<a\s[^>]*target\s*=\s*["']_blank["'][^>]*>/gi;
    for (let i = 0; i < lines.length; i++) {
      let match;
      while ((match = linkPattern.exec(lines[i])) !== null) {
        const tag = match[0];
        const hasWarning =
          /opens?\s+in\s+(a\s+)?new\s+(window|tab)/i.test(lines[i]) ||
          /aria-label\s*=\s*["'][^"']*new\s+(window|tab)/i.test(tag) ||
          /visually-hidden/i.test(lines[i]) ||
          /sr-only/i.test(lines[i]);

        if (!hasWarning) {
          violations.push({
            ruleId: 'KF-007', severity: 'MUST', file: ctx.filePath, line: i + 1, column: match.index,
            message: 'Link opens in new window/tab without warning to users',
            suggestion: 'Add visually hidden text "(opens in new tab)" or include in aria-label',
            autoFixAvailable: true,
          });
        }
      }
    }
  }

  private checkAriaRequiredHtml(lines: string[], ctx: AnalyzerContext, violations: Violation[]): void {
    const content = lines.join('\n');
    // Check elements with role that should have aria-required
    const rolePattern = /<[^>]+role\s*=\s*["'](textbox|combobox|listbox|spinbutton)[^>]*>/gi;
    let match;
    while ((match = rolePattern.exec(content)) !== null) {
      const tag = match[0];
      if (/\brequired\b/i.test(tag) && !/aria-required/i.test(tag)) {
        const lineNum = content.slice(0, match.index).split('\n').length;
        violations.push({
          ruleId: 'FM-001', severity: 'MUST', file: ctx.filePath, line: lineNum, column: 0,
          message: 'Custom control has required but missing aria-required="true"',
          suggestion: 'Add aria-required="true" for assistive technology support',
          autoFixAvailable: true,
        });
      }
    }
  }

  private checkLangAttributeHtml(ctx: AnalyzerContext, violations: Violation[]): void {
    if (!ctx.filePath.endsWith('.html') && !ctx.filePath.endsWith('.htm')) return;
    const hasHtmlTag = /<html\b/i.test(ctx.fileContent);
    if (!hasHtmlTag) return;

    const hasLang = /<html\s[^>]*lang\s*=\s*["'][^"']+["']/i.test(ctx.fileContent);
    if (!hasLang) {
      violations.push({
        ruleId: 'IA-013', severity: 'MUST', file: ctx.filePath, line: 1, column: 0,
        message: '<html> element missing lang attribute',
        suggestion: 'Add lang="en" (or appropriate language code) to the <html> tag',
        autoFixAvailable: true,
      });
    }
  }

  private checkLandmarksHtml(ctx: AnalyzerContext, violations: Violation[]): void {
    const content = ctx.fileContent;
    const isPage = ctx.filePath.endsWith('.html') || ctx.filePath.endsWith('.htm');
    if (!isPage) return;

    if (!/<main\b/i.test(content) && !/role\s*=\s*["']main["']/i.test(content)) {
      violations.push({
        ruleId: 'IA-012', severity: 'MUST', file: ctx.filePath, line: 1, column: 0,
        message: 'Page missing <main> landmark region',
        suggestion: 'Wrap primary content in <main> or add role="main"',
        autoFixAvailable: false,
      });
    }

    if (!/<nav\b/i.test(content) && !/role\s*=\s*["']navigation["']/i.test(content)) {
      if (/<a\s/i.test(content)) {
        violations.push({
          ruleId: 'IA-012', severity: 'MUST', file: ctx.filePath, line: 1, column: 0,
          message: 'Page has links but missing <nav> landmark region',
          suggestion: 'Wrap navigation links in <nav aria-label="...">',
          autoFixAvailable: false,
        });
      }
    }
  }

  private checkDuplicateIdsHtml(lines: string[], ctx: AnalyzerContext, violations: Violation[]): void {
    const idMap = new Map<string, { count: number; lines: number[] }>();
    const idPattern = /\bid\s*=\s*["']([^"']+)["']/gi;

    for (let i = 0; i < lines.length; i++) {
      let match;
      while ((match = idPattern.exec(lines[i])) !== null) {
        const id = match[1];
        const entry = idMap.get(id) ?? { count: 0, lines: [] };
        entry.count++;
        entry.lines.push(i + 1);
        idMap.set(id, entry);
      }
    }

    for (const [id, entry] of idMap) {
      if (entry.count > 1) {
        violations.push({
          ruleId: 'IA-014', severity: 'MUST', file: ctx.filePath, line: entry.lines[0], column: 0,
          message: `Duplicate id="${id}" found ${entry.count} times (lines: ${entry.lines.join(', ')})`,
          suggestion: 'Make each id unique within the page',
          autoFixAvailable: false,
        });
      }
    }
  }

  private analyzeJsx(ctx: AnalyzerContext): Violation[] {
    const violations: Violation[] = [];
    let ast: any;

    try {
      ast = parser.parse(ctx.fileContent, {
        sourceType: 'module',
        plugins: ['jsx', 'typescript', 'decorators-legacy'],
        errorRecovery: true,
      });
    } catch {
      return violations;
    }

    const headings: { level: number; line: number }[] = [];
    const hasSkipLink = { value: false };
    walkAst(ast, {
      JSXOpeningElement: (path: any) => {
        const node = path.node;
        const name = node.name?.name ?? node.name?.property?.name ?? '';
        const line = node.loc?.start?.line ?? 0;
        const col = node.loc?.start?.column ?? 0;

        // IM-001 / IM-003: img without alt
        if (name === 'img' || name === 'Image') {
          if (!this.jsxHasAttr(node, 'alt') && !this.jsxHasAttr(node, 'aria-label') && !this.jsxHasAttr(node, 'aria-labelledby')) {
            violations.push({
              ruleId: 'IM-001', severity: 'MUST', file: ctx.filePath, line, column: col,
              message: `<${name}> missing alt text or aria-label`,
              suggestion: 'Add alt="description" or alt="" for decorative images',
              autoFixAvailable: true,
            });
          }
        }

        // HD-001: Track heading levels
        const headingMatch = name.match?.(/^h([1-6])$/i);
        if (headingMatch) {
          headings.push({ level: parseInt(headingMatch[1]), line });
        }

        // KF-001: onClick without keyboard handler on non-interactive elements
        if (this.jsxHasAttr(node, 'onClick') || this.jsxHasAttr(node, 'onPress')) {
          const isInteractive = ['a', 'button', 'input', 'select', 'textarea', 'summary'].includes(name);
          const hasKeyHandler = this.jsxHasAttr(node, 'onKeyDown') || this.jsxHasAttr(node, 'onKeyUp') || this.jsxHasAttr(node, 'onKeyPress');
          if (!isInteractive && !hasKeyHandler) {
            violations.push({
              ruleId: 'KF-001', severity: 'MUST', file: ctx.filePath, line, column: col,
              message: `Non-interactive <${name}> has click handler without keyboard handler`,
              suggestion: 'Add onKeyDown handler and tabIndex={0}, or use a <button>',
              autoFixAvailable: true,
            });
          }
        }

        // TYP-001: <u> tag for non-interactive text
        if (name === 'u') {
          violations.push({
            ruleId: 'TYP-001', severity: 'MUST', file: ctx.filePath, line, column: col,
            message: '<u> tag used for non-interactive text — underlines should indicate links only',
            suggestion: 'Remove <u> tag or replace with <span>',
            autoFixAvailable: true,
          });
        }

        // CC-004: Links removing underline
        if (name === 'a' || name === 'Link') {
          const style = this.jsxGetAttrValue(node, 'style');
          if (style && typeof style === 'string' && style.includes('none') && style.includes('textDecoration')) {
            violations.push({
              ruleId: 'CC-004', severity: 'MUST', file: ctx.filePath, line, column: col,
              message: 'Link appears to remove underline — may rely on color alone',
              suggestion: 'Ensure links are distinguishable by non-color cues',
              autoFixAvailable: true,
            });
          }
        }

        // Skip link detection
        if (name === 'a' || name === 'Link') {
          const href = this.jsxGetAttrValue(node, 'href');
          if (typeof href === 'string' && (href.startsWith('#main') || href === '#content')) {
            hasSkipLink.value = true;
          }

          // KF-007: target="_blank" without warning
          const target = this.jsxGetAttrValue(node, 'target');
          if (target === '_blank') {
            const ariaLabel = this.jsxGetAttrValue(node, 'aria-label');
            const hasWarningInLabel = typeof ariaLabel === 'string' && /new\s+(window|tab)/i.test(ariaLabel);
            if (!hasWarningInLabel) {
              violations.push({
                ruleId: 'KF-007', severity: 'MUST', file: ctx.filePath, line, column: col,
                message: 'Link opens in new window/tab without warning to users',
                suggestion: 'Add aria-label with "(opens in new tab)" or visually hidden warning text',
                autoFixAvailable: true,
              });
            }
          }
        }
      },
    });

    // HD-001: Validate heading sequence
    this.validateHeadingSequence(headings, ctx, violations);

    // KF-006: Skip link check for layout files
    const isLayout = ctx.filePath.includes('layout') || ctx.filePath.includes('Layout') ||
      ctx.filePath.includes('_app') || ctx.filePath.includes('index');
    const hasMain = ctx.fileContent.includes('<main') || ctx.fileContent.includes('role="main"');
    if (isLayout && hasMain && !hasSkipLink.value) {
      violations.push({
        ruleId: 'KF-006', severity: 'MUST', file: ctx.filePath, line: 1, column: 0,
        message: 'No skip-to-content link found in layout file',
        suggestion: 'Add <a href="#main-content" className="skip-link">Skip to content</a> at the top',
        autoFixAvailable: true,
      });
    }

    return violations;
  }

  // --- Helpers ---

  private validateHeadingSequence(headings: { level: number; line: number }[], ctx: AnalyzerContext, violations: Violation[]): void {
    for (let i = 1; i < headings.length; i++) {
      const prev = headings[i - 1];
      const curr = headings[i];
      if (curr.level > prev.level + 1) {
        violations.push({
          ruleId: 'HD-001', severity: 'MUST', file: ctx.filePath, line: curr.line, column: 0,
          message: `Heading h${curr.level} skips level after h${prev.level}`,
          suggestion: `Use h${prev.level + 1} instead of h${curr.level}`,
          autoFixAvailable: true,
        });
      }
    }
  }

  private jsxHasAttr(node: any, name: string): boolean {
    const camelName = name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
    return (node.attributes ?? []).some(
      (attr: any) => attr.name?.name === name || attr.name?.name === camelName,
    );
  }

  private jsxGetAttrValue(node: any, name: string): unknown {
    const attr = (node.attributes ?? []).find((a: any) => a.name?.name === name);
    if (!attr) return undefined;
    if (attr.value?.type === 'StringLiteral') return attr.value.value;
    if (attr.value?.type === 'JSXExpressionContainer') {
      if (attr.value.expression?.type === 'StringLiteral') return attr.value.expression.value;
    }
    return '[dynamic]';
  }
}
