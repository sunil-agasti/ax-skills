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
    this.checkAriaRolesHtml(lines, ctx, violations);
    this.checkDeprecatedElementsHtml(lines, ctx, violations);
    this.checkMediaCaptionsHtml(lines, ctx, violations);
    this.checkListStructureHtml(lines, ctx, violations);
    this.checkTableStructureHtml(ctx, violations);
    this.checkIframesTitlesHtml(lines, ctx, violations);
    this.checkAreaAltHtml(lines, ctx, violations);
    this.checkObjectAltHtml(lines, ctx, violations);
    this.checkViewportMetaHtml(lines, ctx, violations);
    this.checkMetaRefreshHtml(lines, ctx, violations);
    this.checkDocumentTitleHtml(ctx, violations);
    this.checkValidLangHtml(ctx, violations);
    this.checkButtonNamesHtml(lines, ctx, violations);
    this.checkFormInputLabelsHtml(ctx, violations);
    this.checkH1PresentHtml(ctx, violations);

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

  private static VALID_ARIA_ROLES = new Set([
    'alert', 'alertdialog', 'application', 'article', 'banner', 'button', 'cell', 'checkbox',
    'columnheader', 'combobox', 'complementary', 'contentinfo', 'definition', 'dialog', 'directory',
    'document', 'feed', 'figure', 'form', 'grid', 'gridcell', 'group', 'heading', 'img', 'link',
    'list', 'listbox', 'listitem', 'log', 'main', 'marquee', 'math', 'menu', 'menubar', 'menuitem',
    'menuitemcheckbox', 'menuitemradio', 'navigation', 'none', 'note', 'option', 'presentation',
    'progressbar', 'radio', 'radiogroup', 'region', 'row', 'rowgroup', 'rowheader', 'scrollbar',
    'search', 'searchbox', 'separator', 'slider', 'spinbutton', 'status', 'switch', 'tab',
    'table', 'tablist', 'tabpanel', 'term', 'textbox', 'timer', 'toolbar', 'tooltip', 'tree',
    'treegrid', 'treeitem',
  ]);

  private static DEPRECATED_ROLES = new Set(['directory', 'doc-biblioentry', 'doc-biblioref']);

  private static ROLE_REQUIRED_ATTRS: Record<string, string[]> = {
    checkbox: ['aria-checked'], combobox: ['aria-expanded'], heading: ['aria-level'],
    meter: ['aria-valuenow'], option: ['aria-selected'], radio: ['aria-checked'],
    scrollbar: ['aria-controls', 'aria-valuenow'], separator: ['aria-valuenow'],
    slider: ['aria-valuenow'], switch: ['aria-checked'],
  };

  private static VALID_LANG_CODES = new Set([
    'aa', 'ab', 'af', 'ak', 'am', 'an', 'ar', 'as', 'av', 'ay', 'az', 'ba', 'be', 'bg', 'bh',
    'bi', 'bm', 'bn', 'bo', 'br', 'bs', 'ca', 'ce', 'ch', 'co', 'cr', 'cs', 'cu', 'cv', 'cy',
    'da', 'de', 'dv', 'dz', 'ee', 'el', 'en', 'eo', 'es', 'et', 'eu', 'fa', 'ff', 'fi', 'fj',
    'fo', 'fr', 'fy', 'ga', 'gd', 'gl', 'gn', 'gu', 'gv', 'ha', 'he', 'hi', 'ho', 'hr', 'ht',
    'hu', 'hy', 'hz', 'ia', 'id', 'ie', 'ig', 'ii', 'ik', 'in', 'io', 'is', 'it', 'iu', 'ja',
    'jv', 'ka', 'kg', 'ki', 'kj', 'kk', 'kl', 'km', 'kn', 'ko', 'kr', 'ks', 'ku', 'kv', 'kw',
    'ky', 'la', 'lb', 'lg', 'li', 'ln', 'lo', 'lt', 'lu', 'lv', 'mg', 'mh', 'mi', 'mk', 'ml',
    'mn', 'mr', 'ms', 'mt', 'my', 'na', 'nb', 'nd', 'ne', 'ng', 'nl', 'nn', 'no', 'nr', 'nv',
    'ny', 'oc', 'oj', 'om', 'or', 'os', 'pa', 'pi', 'pl', 'ps', 'pt', 'qu', 'rm', 'rn', 'ro',
    'ru', 'rw', 'sa', 'sc', 'sd', 'se', 'sg', 'si', 'sk', 'sl', 'sm', 'sn', 'so', 'sq', 'sr',
    'ss', 'st', 'su', 'sv', 'sw', 'ta', 'te', 'tg', 'th', 'ti', 'tk', 'tl', 'tn', 'to', 'tr',
    'ts', 'tt', 'tw', 'ty', 'ug', 'uk', 'ur', 'uz', 've', 'vi', 'vo', 'wa', 'wo', 'xh', 'yi',
    'yo', 'za', 'zh', 'zu',
  ]);

  private checkAriaRolesHtml(lines: string[], ctx: AnalyzerContext, violations: Violation[]): void {
    const content = lines.join('\n');
    const rolePattern = /\brole\s*=\s*["']([^"']+)["']/gi;
    let match;
    while ((match = rolePattern.exec(content)) !== null) {
      const role = match[1].trim().toLowerCase();
      const lineNum = content.slice(0, match.index).split('\n').length;

      if (!HtmlJsxAnalyzer.VALID_ARIA_ROLES.has(role)) {
        violations.push({
          ruleId: 'AR-006', severity: 'MUST', file: ctx.filePath, line: lineNum, column: 0,
          message: `Invalid ARIA role="${role}"`,
          suggestion: 'Use a valid WAI-ARIA role',
          autoFixAvailable: false,
        });
      }
      if (HtmlJsxAnalyzer.DEPRECATED_ROLES.has(role)) {
        violations.push({
          ruleId: 'AR-002', severity: 'SHOULD', file: ctx.filePath, line: lineNum, column: 0,
          message: `Deprecated ARIA role="${role}"`,
          suggestion: 'Use a current ARIA role equivalent',
          autoFixAvailable: false,
        });
      }
      const required = HtmlJsxAnalyzer.ROLE_REQUIRED_ATTRS[role];
      if (required) {
        const surroundingTag = content.slice(Math.max(0, content.lastIndexOf('<', match.index)), content.indexOf('>', match.index) + 1);
        for (const attr of required) {
          if (!new RegExp(`\\b${attr}\\s*=`, 'i').test(surroundingTag)) {
            violations.push({
              ruleId: 'AR-001', severity: 'MUST', file: ctx.filePath, line: lineNum, column: 0,
              message: `role="${role}" requires ${attr} attribute`,
              suggestion: `Add ${attr} to the element with role="${role}"`,
              autoFixAvailable: false,
            });
          }
        }
      }
    }

    // AR-005: body must not be aria-hidden
    if (/<body\s[^>]*aria-hidden\s*=\s*["']true["']/i.test(content)) {
      violations.push({
        ruleId: 'AR-005', severity: 'MUST', file: ctx.filePath, line: 1, column: 0,
        message: 'Document body has aria-hidden="true" — hides all content from assistive technology',
        suggestion: 'Remove aria-hidden="true" from the <body> element',
        autoFixAvailable: true,
      });
    }

    // AR-003: Dialog elements must have accessible names
    const dialogPattern = /<(?:dialog|[^>]+role\s*=\s*["'](?:dialog|alertdialog)["'])\s[^>]*>/gi;
    let dMatch;
    while ((dMatch = dialogPattern.exec(content)) !== null) {
      const tag = dMatch[0];
      if (!/aria-label\s*=/i.test(tag) && !/aria-labelledby\s*=/i.test(tag) && !/title\s*=/i.test(tag)) {
        const lineNum = content.slice(0, dMatch.index).split('\n').length;
        violations.push({
          ruleId: 'AR-003', severity: 'MUST', file: ctx.filePath, line: lineNum, column: 0,
          message: 'Dialog/alertdialog missing accessible name',
          suggestion: 'Add aria-label or aria-labelledby to the dialog element',
          autoFixAvailable: false,
        });
      }
    }
  }

  private checkDeprecatedElementsHtml(lines: string[], ctx: AnalyzerContext, violations: Violation[]): void {
    for (let i = 0; i < lines.length; i++) {
      if (/<marquee\b/i.test(lines[i])) {
        violations.push({
          ruleId: 'DP-001', severity: 'MUST', file: ctx.filePath, line: i + 1, column: 0,
          message: '<marquee> element is deprecated — creates inaccessible moving content',
          suggestion: 'Replace with CSS animation that respects prefers-reduced-motion',
          autoFixAvailable: false,
        });
      }
      if (/<blink\b/i.test(lines[i])) {
        violations.push({
          ruleId: 'DP-002', severity: 'MUST', file: ctx.filePath, line: i + 1, column: 0,
          message: '<blink> element is deprecated — can trigger seizures',
          suggestion: 'Remove the <blink> element entirely',
          autoFixAvailable: true,
        });
      }
    }
  }

  private checkMediaCaptionsHtml(lines: string[], ctx: AnalyzerContext, violations: Violation[]): void {
    const content = lines.join('\n');
    const videoPattern = /<video\b[\s\S]*?<\/video>/gi;
    let match;
    while ((match = videoPattern.exec(content)) !== null) {
      if (!/<track\b[^>]*kind\s*=\s*["'](?:captions|subtitles)["']/i.test(match[0])) {
        const lineNum = content.slice(0, match.index).split('\n').length;
        violations.push({
          ruleId: 'MD-001', severity: 'MUST', file: ctx.filePath, line: lineNum, column: 0,
          message: '<video> missing captions track',
          suggestion: 'Add <track kind="captions" src="captions.vtt" srclang="en">',
          autoFixAvailable: false,
        });
      }
    }

    const audioPattern = /<audio\b[\s\S]*?<\/audio>/gi;
    while ((match = audioPattern.exec(content)) !== null) {
      if (!/<track\b/i.test(match[0])) {
        const lineNum = content.slice(0, match.index).split('\n').length;
        violations.push({
          ruleId: 'MD-002', severity: 'MUST', file: ctx.filePath, line: lineNum, column: 0,
          message: '<audio> missing captions or transcript',
          suggestion: 'Add <track kind="captions"> or provide a text transcript nearby',
          autoFixAvailable: false,
        });
      }
    }
  }

  private checkListStructureHtml(lines: string[], ctx: AnalyzerContext, violations: Violation[]): void {
    const content = lines.join('\n');
    // LT-002: li outside of ul/ol/menu
    const liPattern = /<li\b/gi;
    let match;
    while ((match = liPattern.exec(content)) !== null) {
      const before = content.slice(Math.max(0, match.index - 500), match.index);
      const lastOpenList = Math.max(before.lastIndexOf('<ul'), before.lastIndexOf('<ol'), before.lastIndexOf('<menu'));
      const lastCloseList = Math.max(before.lastIndexOf('</ul>'), before.lastIndexOf('</ol>'), before.lastIndexOf('</menu>'));
      if (lastOpenList === -1 || lastCloseList > lastOpenList) {
        const lineNum = content.slice(0, match.index).split('\n').length;
        violations.push({
          ruleId: 'LT-002', severity: 'MUST', file: ctx.filePath, line: lineNum, column: 0,
          message: '<li> element is not inside a <ul>, <ol>, or <menu>',
          suggestion: 'Wrap <li> elements in a <ul> or <ol> container',
          autoFixAvailable: false,
        });
      }
    }

    // LT-004: Tables without caption/aria-label
    const tablePattern = /<table\b[^>]*>/gi;
    while ((match = tablePattern.exec(content)) !== null) {
      const tag = match[0];
      const afterTable = content.slice(match.index, match.index + 500);
      const hasCaption = /<caption\b/i.test(afterTable);
      const hasAriaLabel = /aria-label\s*=/i.test(tag) || /aria-labelledby\s*=/i.test(tag);
      if (!hasCaption && !hasAriaLabel) {
        const lineNum = content.slice(0, match.index).split('\n').length;
        violations.push({
          ruleId: 'LT-004', severity: 'MUST', file: ctx.filePath, line: lineNum, column: 0,
          message: '<table> missing caption or aria-label',
          suggestion: 'Add a <caption> element or aria-label to describe the table',
          autoFixAvailable: false,
        });
      }
    }

    // LT-007: Invalid scope on th
    const scopePattern = /<th\b[^>]*scope\s*=\s*["']([^"']+)["']/gi;
    while ((match = scopePattern.exec(content)) !== null) {
      const scope = match[1].toLowerCase();
      if (!['row', 'col', 'rowgroup', 'colgroup'].includes(scope)) {
        const lineNum = content.slice(0, match.index).split('\n').length;
        violations.push({
          ruleId: 'LT-007', severity: 'SHOULD', file: ctx.filePath, line: lineNum, column: 0,
          message: `Invalid scope="${scope}" on <th>`,
          suggestion: 'Use scope="row", "col", "rowgroup", or "colgroup"',
          autoFixAvailable: false,
        });
      }
    }
  }

  private checkTableStructureHtml(ctx: AnalyzerContext, violations: Violation[]): void {
    const content = ctx.fileContent;
    // LT-005: td without headers in complex tables (tables with multiple th rows)
    const tablePattern = /<table\b[\s\S]*?<\/table>/gi;
    let match;
    while ((match = tablePattern.exec(content)) !== null) {
      const table = match[0];
      const thCount = (table.match(/<th\b/gi) || []).length;
      const tdCount = (table.match(/<td\b/gi) || []).length;
      if (thCount > 1 && tdCount > 0) {
        const hasTdHeaders = /<td\b[^>]*headers\s*=/i.test(table);
        const hasThScope = /<th\b[^>]*scope\s*=/i.test(table);
        if (!hasTdHeaders && !hasThScope) {
          const lineNum = content.slice(0, match.index).split('\n').length;
          violations.push({
            ruleId: 'LT-005', severity: 'MUST', file: ctx.filePath, line: lineNum, column: 0,
            message: 'Complex table: td cells not associated with headers',
            suggestion: 'Add scope to <th> elements or headers attribute to <td> elements',
            autoFixAvailable: false,
          });
        }
      }
    }
  }

  private checkIframesTitlesHtml(lines: string[], ctx: AnalyzerContext, violations: Violation[]): void {
    for (let i = 0; i < lines.length; i++) {
      const iframeMatch = lines[i].match(/<iframe\b[^>]*>/i);
      if (iframeMatch) {
        const tag = iframeMatch[0];
        if (!/\btitle\s*=/i.test(tag) && !/aria-label\s*=/i.test(tag)) {
          violations.push({
            ruleId: 'IM-008', severity: 'MUST', file: ctx.filePath, line: i + 1, column: 0,
            message: '<iframe> missing title attribute',
            suggestion: 'Add title="Description of frame content" to the iframe',
            autoFixAvailable: false,
          });
        }
      }
    }
  }

  private checkAreaAltHtml(lines: string[], ctx: AnalyzerContext, violations: Violation[]): void {
    for (let i = 0; i < lines.length; i++) {
      const areaMatch = lines[i].match(/<area\b[^>]*>/i);
      if (areaMatch && !/\balt\s*=/i.test(areaMatch[0])) {
        violations.push({
          ruleId: 'IM-009', severity: 'MUST', file: ctx.filePath, line: i + 1, column: 0,
          message: '<area> element missing alt attribute',
          suggestion: 'Add alt="description" to the image map area',
          autoFixAvailable: false,
        });
      }
    }
  }

  private checkObjectAltHtml(lines: string[], ctx: AnalyzerContext, violations: Violation[]): void {
    for (let i = 0; i < lines.length; i++) {
      const objMatch = lines[i].match(/<object\b[^>]*>/i);
      if (objMatch) {
        const tag = objMatch[0];
        if (!/\btitle\s*=/i.test(tag) && !/aria-label\s*=/i.test(tag) && !/aria-labelledby\s*=/i.test(tag)) {
          violations.push({
            ruleId: 'IM-010', severity: 'MUST', file: ctx.filePath, line: i + 1, column: 0,
            message: '<object> element missing accessible name',
            suggestion: 'Add title, aria-label, or aria-labelledby to the object element',
            autoFixAvailable: false,
          });
        }
      }
    }
  }

  private checkViewportMetaHtml(lines: string[], ctx: AnalyzerContext, violations: Violation[]): void {
    for (let i = 0; i < lines.length; i++) {
      const viewportMatch = lines[i].match(/<meta\s[^>]*name\s*=\s*["']viewport["'][^>]*content\s*=\s*["']([^"']+)["']/i);
      if (viewportMatch) {
        const content = viewportMatch[1];
        if (/user-scalable\s*=\s*no/i.test(content) || /maximum-scale\s*=\s*1(?:\.0)?(?:\s|;|$)/i.test(content)) {
          violations.push({
            ruleId: 'IA-017', severity: 'MUST', file: ctx.filePath, line: i + 1, column: 0,
            message: 'Viewport meta disables or limits user zoom',
            suggestion: 'Remove user-scalable=no and set maximum-scale to at least 5.0',
            autoFixAvailable: true,
          });
        }
      }
    }
  }

  private checkMetaRefreshHtml(lines: string[], ctx: AnalyzerContext, violations: Violation[]): void {
    for (let i = 0; i < lines.length; i++) {
      if (/<meta\s[^>]*http-equiv\s*=\s*["']refresh["']/i.test(lines[i])) {
        violations.push({
          ruleId: 'IA-018', severity: 'MUST', file: ctx.filePath, line: i + 1, column: 0,
          message: '<meta http-equiv="refresh"> used for auto-redirect or refresh',
          suggestion: 'Use server-side redirects instead of meta refresh',
          autoFixAvailable: false,
        });
      }
    }
  }

  private checkDocumentTitleHtml(ctx: AnalyzerContext, violations: Violation[]): void {
    if (!ctx.filePath.endsWith('.html') && !ctx.filePath.endsWith('.htm')) return;
    const content = ctx.fileContent;
    if (!/<head\b/i.test(content)) return;

    const titleMatch = content.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
    if (!titleMatch || !titleMatch[1].trim()) {
      violations.push({
        ruleId: 'IA-015', severity: 'MUST', file: ctx.filePath, line: 1, column: 0,
        message: 'Document missing or empty <title> element',
        suggestion: 'Add a descriptive <title> in the <head>',
        autoFixAvailable: false,
      });
    }
  }

  private checkValidLangHtml(ctx: AnalyzerContext, violations: Violation[]): void {
    if (!ctx.filePath.endsWith('.html') && !ctx.filePath.endsWith('.htm')) return;
    const langMatch = ctx.fileContent.match(/<html\s[^>]*lang\s*=\s*["']([^"']+)["']/i);
    if (langMatch) {
      const lang = langMatch[1].split('-')[0].toLowerCase();
      if (!HtmlJsxAnalyzer.VALID_LANG_CODES.has(lang)) {
        const lineNum = ctx.fileContent.slice(0, langMatch.index).split('\n').length;
        violations.push({
          ruleId: 'IA-016', severity: 'SHOULD', file: ctx.filePath, line: lineNum, column: 0,
          message: `Invalid lang="${langMatch[1]}" — not a valid BCP 47 language tag`,
          suggestion: 'Use a valid language code like "en", "en-US", "fr", "de"',
          autoFixAvailable: false,
        });
      }
    }
  }

  private checkButtonNamesHtml(lines: string[], ctx: AnalyzerContext, violations: Violation[]): void {
    const content = lines.join('\n');
    const buttonPattern = /<button\b[^>]*>[\s\S]*?<\/button>/gi;
    let match;
    while ((match = buttonPattern.exec(content)) !== null) {
      const full = match[0];
      const tag = full.match(/<button\b[^>]*>/i)?.[0] ?? '';
      const innerText = full.replace(/<[^>]*>/g, '').trim();
      const hasAriaLabel = /aria-label\s*=/i.test(tag) || /aria-labelledby\s*=/i.test(tag);
      const hasTitle = /\btitle\s*=/i.test(tag);
      if (!innerText && !hasAriaLabel && !hasTitle) {
        const lineNum = content.slice(0, match.index).split('\n').length;
        violations.push({
          ruleId: 'FM-007', severity: 'MUST', file: ctx.filePath, line: lineNum, column: 0,
          message: '<button> has no accessible name (no text content, aria-label, or title)',
          suggestion: 'Add text content, aria-label, or title to the button',
          autoFixAvailable: false,
        });
      }
    }
  }

  private checkFormInputLabelsHtml(ctx: AnalyzerContext, violations: Violation[]): void {
    const content = ctx.fileContent;
    const inputPattern = /<(input|select|textarea)\b[^>]*>/gi;
    let match;
    while ((match = inputPattern.exec(content)) !== null) {
      const tag = match[0];
      const tagName = match[1].toLowerCase();
      const typeMatch = tag.match(/type\s*=\s*["'](\w+)["']/i);
      const type = typeMatch ? typeMatch[1].toLowerCase() : '';
      if (['hidden', 'submit', 'button', 'reset', 'image'].includes(type)) continue;

      const hasAriaLabel = /aria-label\s*=/i.test(tag);
      const hasAriaLabelledBy = /aria-labelledby\s*=/i.test(tag);
      const idMatch = tag.match(/\bid\s*=\s*["']([^"']+)["']/i);
      const hasLabelFor = idMatch ? new RegExp(`<label[^>]+for\\s*=\\s*["']${idMatch[1]}["']`, 'i').test(content) : false;
      const hasPlaceholder = /placeholder\s*=/i.test(tag);

      if (!hasAriaLabel && !hasAriaLabelledBy && !hasLabelFor) {
        const lineNum = content.slice(0, match.index).split('\n').length;
        const ruleId = tagName === 'select' ? 'FM-008' : tagName === 'textarea' ? 'FM-009' : 'FM-005';
        violations.push({
          ruleId, severity: 'MUST', file: ctx.filePath, line: lineNum, column: 0,
          message: `<${tagName}> missing associated label${hasPlaceholder ? ' (placeholder is not a substitute for a label)' : ''}`,
          suggestion: 'Add a <label for="..."> element or aria-label attribute',
          autoFixAvailable: false,
        });
      }
    }
  }

  private checkH1PresentHtml(ctx: AnalyzerContext, violations: Violation[]): void {
    if (!ctx.filePath.endsWith('.html') && !ctx.filePath.endsWith('.htm')) return;
    if (!/<h1\b/i.test(ctx.fileContent)) {
      violations.push({
        ruleId: 'HD-005', severity: 'SHOULD', file: ctx.filePath, line: 1, column: 0,
        message: 'Page has no <h1> heading',
        suggestion: 'Add an <h1> heading to identify the main content of the page',
        autoFixAvailable: false,
      });
    }
  }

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

        // IM-008: iframe without title
        if (name === 'iframe') {
          if (!this.jsxHasAttr(node, 'title') && !this.jsxHasAttr(node, 'aria-label')) {
            violations.push({
              ruleId: 'IM-008', severity: 'MUST', file: ctx.filePath, line, column: col,
              message: '<iframe> missing title attribute',
              suggestion: 'Add title="Description of frame content"',
              autoFixAvailable: false,
            });
          }
        }

        // DP-001/DP-002: Deprecated elements
        if (name === 'marquee') {
          violations.push({
            ruleId: 'DP-001', severity: 'MUST', file: ctx.filePath, line, column: col,
            message: '<marquee> is deprecated — creates inaccessible moving content',
            suggestion: 'Replace with CSS animation respecting prefers-reduced-motion',
            autoFixAvailable: false,
          });
        }
        if (name === 'blink') {
          violations.push({
            ruleId: 'DP-002', severity: 'MUST', file: ctx.filePath, line, column: col,
            message: '<blink> is deprecated — can trigger seizures',
            suggestion: 'Remove the <blink> element',
            autoFixAvailable: true,
          });
        }

        // FM-007: Button without accessible name
        if (name === 'button' || name === 'Button') {
          if (!this.jsxHasAttr(node, 'aria-label') && !this.jsxHasAttr(node, 'aria-labelledby') && !this.jsxHasAttr(node, 'title')) {
            // Check if button has children (text content) — can't fully check in AST opening element
            // Flag icon-only buttons that have no label attrs
            if (this.jsxHasAttr(node, 'aria-hidden') || name === 'Button') {
              // Likely an icon button — needs label
            }
          }
        }

        // AR-001/AR-002/AR-003/AR-006: ARIA role validation
        if (this.jsxHasAttr(node, 'role')) {
          const role = this.jsxGetAttrValue(node, 'role');
          if (typeof role === 'string') {
            const r = role.trim().toLowerCase();
            if (!HtmlJsxAnalyzer.VALID_ARIA_ROLES.has(r)) {
              violations.push({
                ruleId: 'AR-006', severity: 'MUST', file: ctx.filePath, line, column: col,
                message: `Invalid ARIA role="${r}"`,
                suggestion: 'Use a valid WAI-ARIA role',
                autoFixAvailable: false,
              });
            }
            if (HtmlJsxAnalyzer.DEPRECATED_ROLES.has(r)) {
              violations.push({
                ruleId: 'AR-002', severity: 'SHOULD', file: ctx.filePath, line, column: col,
                message: `Deprecated ARIA role="${r}"`,
                suggestion: 'Use a current ARIA role equivalent',
                autoFixAvailable: false,
              });
            }
            // AR-003: Dialog without accessible name
            if ((r === 'dialog' || r === 'alertdialog') && !this.jsxHasAttr(node, 'aria-label') && !this.jsxHasAttr(node, 'aria-labelledby')) {
              violations.push({
                ruleId: 'AR-003', severity: 'MUST', file: ctx.filePath, line, column: col,
                message: `Element with role="${r}" missing accessible name`,
                suggestion: 'Add aria-label or aria-labelledby',
                autoFixAvailable: false,
              });
            }
            // AR-001: Required ARIA attributes
            const required = HtmlJsxAnalyzer.ROLE_REQUIRED_ATTRS[r];
            if (required) {
              for (const attr of required) {
                if (!this.jsxHasAttr(node, attr)) {
                  violations.push({
                    ruleId: 'AR-001', severity: 'MUST', file: ctx.filePath, line, column: col,
                    message: `role="${r}" requires ${attr}`,
                    suggestion: `Add ${attr} to the element`,
                    autoFixAvailable: false,
                  });
                }
              }
            }
          }
        }

        // AR-005: body with aria-hidden
        if (name === 'body') {
          const ariaHidden = this.jsxGetAttrValue(node, 'aria-hidden');
          if (ariaHidden === 'true' || ariaHidden === true) {
            violations.push({
              ruleId: 'AR-005', severity: 'MUST', file: ctx.filePath, line, column: col,
              message: '<body> has aria-hidden="true" — hides all content',
              suggestion: 'Remove aria-hidden from <body>',
              autoFixAvailable: true,
            });
          }
        }

        // MD-001/MD-002: Media without captions (basic JSX check)
        if (name === 'video' || name === 'Video') {
          // Can't fully check children from opening element, flag for review
        }

        // LT-002: li outside list container (basic check)
        if (name === 'li') {
          // AST parent check would be needed for full validation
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
