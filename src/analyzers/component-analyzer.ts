import * as parser from '@babel/parser';
import { walkAst } from '../utils/ast-helpers.js';
import { Analyzer, AnalyzerContext, AnalyzerResult } from './types.js';
import { Violation, FileType } from '../rules/types.js';

export class ComponentAnalyzer implements Analyzer {
  name = 'component-analyzer';
  supportedTypes: FileType[] = ['jsx', 'tsx'];

  async analyze(ctx: AnalyzerContext): Promise<AnalyzerResult> {
    const start = Date.now();
    const violations: Violation[] = [];

    let ast: any;
    try {
      ast = parser.parse(ctx.fileContent, {
        sourceType: 'module',
        plugins: ['jsx', 'typescript', 'decorators-legacy'],
        errorRecovery: true,
      });
    } catch {
      return { filePath: ctx.filePath, fileType: ctx.fileType, violations, analysisTimeMs: Date.now() - start };
    }

    // Track duplicate aria-labels for IM-002
    const ariaLabels = new Map<string, { count: number; lines: number[] }>();

    walkAst(ast, {
      JSXOpeningElement: (path: any) => {
        const node = path.node;
        const name = node.name?.name ?? node.name?.property?.name ?? '';
        const line = node.loc?.start?.line ?? 0;
        const col = node.loc?.start?.column ?? 0;

        // IM-002: Track aria-label values for duplicate detection
        const ariaLabel = this.getAttrStringValue(node, 'aria-label');
        if (ariaLabel) {
          const entry = ariaLabels.get(ariaLabel) ?? { count: 0, lines: [] };
          entry.count++;
          entry.lines.push(line);
          ariaLabels.set(ariaLabel, entry);
        }

        // KF-003: tabIndex > 0 (disrupts natural tab order)
        const tabIndex = this.getAttrStringValue(node, 'tabIndex') ?? this.getAttrStringValue(node, 'tabindex');
        if (tabIndex) {
          const val = parseInt(tabIndex);
          if (!isNaN(val) && val > 0) {
            violations.push({
              ruleId: 'KF-003',
              severity: 'SHOULD',
              file: ctx.filePath,
              line,
              column: col,
              message: `tabIndex={${val}} is positive — disrupts natural focus order`,
              suggestion: 'Use tabIndex={0} for focusable elements, tabIndex={-1} for programmatic focus',
              autoFixAvailable: false,
            });
          }
        }

        // Check dialog/modal patterns
        const role = this.getAttrStringValue(node, 'role');
        if (role === 'dialog' || role === 'alertdialog' || name === 'dialog' || name === 'Dialog' || name === 'Modal') {
          const hasAriaLabel = this.hasAttr(node, 'aria-label');
          const hasAriaLabelledBy = this.hasAttr(node, 'aria-labelledby');
          if (!hasAriaLabel && !hasAriaLabelledBy) {
            violations.push({
              ruleId: 'FM-002',
              severity: 'MUST',
              file: ctx.filePath,
              line,
              column: col,
              message: `Dialog/modal missing aria-label or aria-labelledby`,
              suggestion: 'Add aria-label="Dialog title" or aria-labelledby pointing to a heading',
              autoFixAvailable: false,
            });
          }
        }

        // IA-010: Interactive element state must be programmatically conveyed
        if (role === 'tab' && !this.hasAttr(node, 'aria-selected')) {
          violations.push({
            ruleId: 'IA-010', severity: 'SHOULD', file: ctx.filePath, line, column: col,
            message: 'Tab element missing aria-selected attribute',
            suggestion: 'Add aria-selected="true" or aria-selected="false" to indicate tab state',
            autoFixAvailable: false,
          });
        }

        if (role === 'switch' && !this.hasAttr(node, 'aria-checked')) {
          violations.push({
            ruleId: 'IA-010', severity: 'SHOULD', file: ctx.filePath, line, column: col,
            message: 'Switch/toggle missing aria-checked attribute',
            suggestion: 'Add aria-checked="true" or aria-checked="false" to indicate toggle state',
            autoFixAvailable: false,
          });
        }

        if (this.hasAttr(node, 'disabled') && !this.hasAttr(node, 'aria-disabled')) {
          const customControls = ['div', 'span', 'li'];
          if (customControls.includes(name) && role) {
            violations.push({
              ruleId: 'IA-010', severity: 'SHOULD', file: ctx.filePath, line, column: col,
              message: `Custom control <${name} role="${role}"> has disabled but missing aria-disabled`,
              suggestion: 'Add aria-disabled="true" for assistive technology support',
              autoFixAvailable: false,
            });
          }
        }

        // IA-011: Non-interactive elements with interactive semantics
        const wrapperElements = ['div', 'span', 'section', 'article', 'li', 'td'];
        if (wrapperElements.includes(name)) {
          const hasInteractiveRole = role === 'link' || role === 'button';
          const hasTabIndex = this.hasAttr(node, 'tabIndex') || this.hasAttr(node, 'tabindex');
          const hasClickHandler = this.hasAttr(node, 'onClick') || this.hasAttr(node, 'onPress');
          const hasHref = this.hasAttr(node, 'href');
          const hasKeyHandler = this.hasAttr(node, 'onKeyDown') || this.hasAttr(node, 'onKeyUp');

          if (hasInteractiveRole && !hasClickHandler && !hasHref && !hasKeyHandler) {
            violations.push({
              ruleId: 'IA-011', severity: 'MUST', file: ctx.filePath, line, column: col,
              message: `<${name} role="${role}"> has interactive role but no click/keyboard handler`,
              suggestion: `Remove role="${role}" or add onClick/onKeyDown handler, or use a <button>/<a> instead`,
              autoFixAvailable: true,
            });
          }
        }

        // KF-008: Non-interactive elements with tabindex="0" but no role/handler
        if (wrapperElements.includes(name)) {
          const tabIndexVal = this.getAttrStringValue(node, 'tabIndex') ?? this.getAttrStringValue(node, 'tabindex');
          if (tabIndexVal === '0' && !role && !this.hasAttr(node, 'onClick') && !this.hasAttr(node, 'onKeyDown')) {
            violations.push({
              ruleId: 'KF-008', severity: 'MUST', file: ctx.filePath, line, column: col,
              message: `<${name} tabIndex={0}> is focusable but has no interactive role or handler`,
              suggestion: 'Remove tabIndex={0} or add a role and keyboard handler',
              autoFixAvailable: true,
            });
          }
        }

        // KF-011: aria-hidden="true" elements with tabindex making them focusable
        const ariaHidden = this.getAttrStringValue(node, 'aria-hidden');
        if (ariaHidden === 'true') {
          const tabIndexVal = this.getAttrStringValue(node, 'tabIndex') ?? this.getAttrStringValue(node, 'tabindex');
          if (tabIndexVal && tabIndexVal !== '-1') {
            violations.push({
              ruleId: 'KF-011', severity: 'MUST', file: ctx.filePath, line, column: col,
              message: `<${name} aria-hidden="true"> has tabIndex={${tabIndexVal}} — hidden elements must not be focusable`,
              suggestion: 'Remove tabIndex or set tabIndex={-1}',
              autoFixAvailable: true,
            });
          }
        }

        // IM-005: ALL CAPS alt text or aria-label
        const altText = this.getAttrStringValue(node, 'alt');
        const ariaLabelText = this.getAttrStringValue(node, 'aria-label');
        for (const [attrName, text] of [['alt', altText], ['aria-label', ariaLabelText]] as const) {
          if (text && text.length > 1 && text === text.toUpperCase() && /[A-Z]/.test(text)) {
            violations.push({
              ruleId: 'IM-005', severity: 'SHOULD', file: ctx.filePath, line, column: col,
              message: `${attrName}="${text}" is in ALL CAPS — screen readers may spell it out`,
              suggestion: `Change to sentence case: ${attrName}="${text.charAt(0) + text.slice(1).toLowerCase()}"`,
              autoFixAvailable: true,
            });
          }
        }

        // IM-004: Decorative images exposed to AT
        if (name === 'img' || name === 'Image') {
          const alt = this.getAttrStringValue(node, 'alt');
          const hasAriaHidden = this.getAttrStringValue(node, 'aria-hidden') === 'true';
          const hasPresentation = this.getAttrStringValue(node, 'role') === 'presentation' || this.getAttrStringValue(node, 'role') === 'none';
          const decorativeAlts = ['', 'icon', 'image', 'logo', 'no data', 'tick', 'check', 'checkmark', 'dot', 'separator', 'divider', 'spacer', 'decoration'];
          if (alt && decorativeAlts.includes(alt.toLowerCase()) && alt !== '' && !hasAriaHidden && !hasPresentation) {
            violations.push({
              ruleId: 'IM-004', severity: 'MUST', file: ctx.filePath, line, column: col,
              message: `Decorative image has non-empty alt="${alt}" — should be hidden from screen readers`,
              suggestion: 'Use alt="" with aria-hidden="true" or role="presentation" for decorative images',
              autoFixAvailable: true,
            });
          }
        }

        // HD-004: Fake headings — divs/spans with heading-like class names
        if (['div', 'span', 'p'].includes(name) && !role) {
          const className = this.getAttrStringValue(node, 'className') ?? this.getAttrStringValue(node, 'class') ?? '';
          const headingClasses = /\b(heading|header|title|section-title|section-header|module-header|page-title|subtitle)\b/i;
          if (headingClasses.test(className)) {
            violations.push({
              ruleId: 'HD-004', severity: 'SHOULD', file: ctx.filePath, line, column: col,
              message: `<${name} className="${className}"> appears to be a heading but lacks heading semantics`,
              suggestion: 'Use <h2>-<h6> or add role="heading" aria-level="2"',
              autoFixAvailable: false,
            });
          }
        }

        // IM-006: aria-hidden="true" on interactive elements
        if (ariaHidden === 'true') {
          const interactiveNames = ['a', 'button', 'input', 'select', 'textarea', 'Link'];
          const interactiveRoles = ['button', 'link', 'checkbox', 'radio', 'textbox', 'combobox'];
          const isInteractive = interactiveNames.includes(name) || (role && interactiveRoles.includes(role));
          if (isInteractive) {
            violations.push({
              ruleId: 'IM-006', severity: 'MUST', file: ctx.filePath, line, column: col,
              message: `Interactive <${name}> has aria-hidden="true" — invisible to screen readers but still clickable`,
              suggestion: 'Remove aria-hidden="true" or use display:none/visibility:hidden to fully hide the element',
              autoFixAvailable: true,
            });
          }
        }

        // Check for inline style issues on JSX
        const styleAttr = (node.attributes ?? []).find(
          (a: any) => a.name?.name === 'style',
        );
        if (styleAttr?.value?.type === 'JSXExpressionContainer') {
          const expr = styleAttr.value.expression;
          if (expr?.type === 'ObjectExpression') {
            for (const prop of expr.properties ?? []) {
              if (prop.type !== 'ObjectProperty') continue;
              const key = prop.key?.name ?? prop.key?.value ?? '';
              const val = prop.value?.value;

              // TYP-006: inline italic on containers
              if (key === 'fontStyle' && val === 'italic') {
                const isContainer = ['div', 'p', 'section', 'article', 'main'].includes(name);
                if (isContainer) {
                  violations.push({
                    ruleId: 'TYP-006',
                    severity: 'MUST',
                    file: ctx.filePath,
                    line,
                    column: col,
                    message: `Inline fontStyle: "italic" on container <${name}>`,
                    suggestion: 'Remove italic from large text containers',
                    autoFixAvailable: true,
                  });
                }
              }

              // TYP-007: inline uppercase on containers
              if (key === 'textTransform' && val === 'uppercase') {
                const isContainer = ['div', 'p', 'section', 'article', 'main'].includes(name);
                if (isContainer) {
                  violations.push({
                    ruleId: 'TYP-007',
                    severity: 'MUST',
                    file: ctx.filePath,
                    line,
                    column: col,
                    message: `Inline textTransform: "uppercase" on container <${name}>`,
                    suggestion: 'Remove uppercase from large text blocks',
                    autoFixAvailable: true,
                  });
                }
              }
            }
          }
        }
      },
    });

    // IM-002: Report duplicate aria-labels
    for (const [label, entry] of ariaLabels) {
      if (entry.count > 1) {
        violations.push({
          ruleId: 'IM-002',
          severity: 'MUST',
          file: ctx.filePath,
          line: entry.lines[0],
          column: 0,
          message: `Duplicate aria-label "${label}" used ${entry.count} times`,
          suggestion: 'Ensure each control has a unique accessible label',
          autoFixAvailable: false,
        });
      }
    }

    return { filePath: ctx.filePath, fileType: ctx.fileType, violations, analysisTimeMs: Date.now() - start };
  }

  private hasAttr(node: any, name: string): boolean {
    return (node.attributes ?? []).some(
      (a: any) =>
        a.name?.name === name ||
        a.name?.name === name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase()),
    );
  }

  private getAttrStringValue(node: any, name: string): string | null {
    const attr = (node.attributes ?? []).find(
      (a: any) =>
        a.name?.name === name ||
        a.name?.name === name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase()),
    );
    if (!attr) return null;
    if (attr.value?.type === 'StringLiteral') return attr.value.value;
    if (attr.value?.type === 'JSXExpressionContainer') {
      const expr = attr.value.expression;
      if (expr?.type === 'StringLiteral') return expr.value;
      if (expr?.type === 'NumericLiteral') return String(expr.value);
    }
    return null;
  }
}
