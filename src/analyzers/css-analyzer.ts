import postcss, { Root, Declaration, Rule as CssRule } from 'postcss';
import { Analyzer, AnalyzerContext, AnalyzerResult } from './types.js';
import { Violation, FileType } from '../rules/types.js';
import { calculateContrast, parseFontSize, isCssColor, isLargeText } from '../utils/color.js';

const INTERACTIVE_SELECTORS = ['input', 'select', 'textarea', 'button', 'a', '[type="submit"]'];
const BLOCK_SELECTORS = ['p', 'div', 'section', 'article', 'main', 'aside', 'blockquote', 'li', 'td', 'th'];

export class CssAnalyzer implements Analyzer {
  name = 'css-analyzer';
  supportedTypes: FileType[] = ['css', 'scss', 'less'];

  async analyze(ctx: AnalyzerContext): Promise<AnalyzerResult> {
    const start = Date.now();
    const violations: Violation[] = [];

    let root: Root;
    try {
      root = postcss.parse(ctx.fileContent, { from: ctx.filePath });
    } catch {
      return { filePath: ctx.filePath, fileType: ctx.fileType, violations, analysisTimeMs: Date.now() - start };
    }

    // Phase 1: Extract CSS custom properties from :root and dark mode
    const cssVars = this.extractCssVariables(root);

    root.walkRules((rule) => {
      const selector = rule.selector;
      const line = rule.source?.start?.line ?? 0;

      const declarations = new Map<string, { value: string; line: number }>();
      rule.walkDecls((decl) => {
        declarations.set(decl.prop, { value: decl.value, line: decl.source?.start?.line ?? line });
      });

      // Determine if this rule is inside a dark mode media query
      const isDarkMode = this.isInsideDarkMode(rule);

      this.checkColorContrast(selector, declarations, ctx, violations, cssVars, isDarkMode);
      this.checkNonTextContrast(selector, declarations, ctx, violations, cssVars, isDarkMode);
      this.checkFontSize(selector, declarations, ctx, violations);
      this.checkInputFontSize(selector, declarations, ctx, violations);
      this.checkFontWeight(selector, declarations, ctx, violations);
      this.checkTextJustify(selector, declarations, ctx, violations);
      this.checkItalicBlocks(selector, declarations, ctx, violations);
      this.checkAllCaps(selector, declarations, ctx, violations);
      this.checkFocusOutline(selector, declarations, ctx, violations);
      this.checkFocusVisible(selector, ctx, violations);
      this.checkTouchTargets(selector, declarations, ctx, violations);
      this.checkReducedMotion(selector, declarations, ctx, violations);
    });

    return { filePath: ctx.filePath, fileType: ctx.fileType, violations, analysisTimeMs: Date.now() - start };
  }

  // --- CSS Variable Resolution ---

  private extractCssVariables(root: Root): { light: Map<string, string>; dark: Map<string, string> } {
    const light = new Map<string, string>();
    const dark = new Map<string, string>();

    root.walkRules((rule) => {
      if (rule.selector !== ':root' && rule.selector !== ':host') return;

      const isDark = this.isInsideDarkMode(rule);
      const target = isDark ? dark : light;

      rule.walkDecls((decl) => {
        if (decl.prop.startsWith('--')) {
          target.set(decl.prop, decl.value);
        }
      });
    });

    return { light, dark };
  }

  private isInsideDarkMode(rule: any): boolean {
    let parent = rule.parent;
    while (parent) {
      if (parent.type === 'atrule' && parent.name === 'media') {
        const params = parent.params?.toLowerCase() ?? '';
        if (params.includes('prefers-color-scheme') && params.includes('dark')) {
          return true;
        }
      }
      parent = parent.parent;
    }
    return false;
  }

  private resolveVar(value: string, cssVars: { light: Map<string, string>; dark: Map<string, string> }, isDarkMode: boolean): string {
    const varMatch = value.match(/var\(\s*(--[a-zA-Z0-9-]+)\s*(?:,\s*([^)]+))?\)/);
    if (!varMatch) return value;

    const varName = varMatch[1];
    const fallback = varMatch[2]?.trim();
    const vars = isDarkMode ? cssVars.dark : cssVars.light;
    const resolved = vars.get(varName) ?? cssVars.light.get(varName) ?? fallback;

    if (resolved) {
      // Recursively resolve nested vars
      return this.resolveVar(resolved, cssVars, isDarkMode);
    }
    return value; // Can't resolve, return original
  }

  private checkColorContrast(
    selector: string,
    decls: Map<string, { value: string; line: number }>,
    ctx: AnalyzerContext,
    violations: Violation[],
    cssVars: { light: Map<string, string>; dark: Map<string, string> },
    isDarkMode: boolean,
  ): void {
    const color = decls.get('color');
    const bg = decls.get('background-color') ?? decls.get('background');

    if (!color || !bg) return;

    // Resolve CSS variables
    const colorVal = this.resolveVar(color.value, cssVars, isDarkMode);
    const bgVal = this.resolveVar(bg.value, cssVars, isDarkMode);

    // Skip if still unresolvable
    if (colorVal.includes('var(') || bgVal.includes('var(')) return;
    if (!isCssColor(colorVal) || !isCssColor(bgVal)) return;

    const result = calculateContrast(colorVal, bgVal);
    if (!result) return;

    const modeLabel = isDarkMode ? ' (dark mode)' : '';
    const fontSize = decls.get('font-size');
    const fontWeight = decls.get('font-weight');
    const sizePx = fontSize ? parseFontSize(fontSize.value) : null;
    const isBold = fontWeight
      ? parseInt(fontWeight.value) >= 700 || fontWeight.value === 'bold'
      : false;
    const large = sizePx ? isLargeText(sizePx, isBold) : false;

    if (large) {
      if (!result.passesLargeText) {
        violations.push({
          ruleId: 'CC-002',
          severity: 'MUST',
          file: ctx.filePath,
          line: color.line,
          column: 0,
          message: `Large text contrast ratio ${result.ratio}:1 is below 3:1 minimum (${selector})${modeLabel}`,
          snippet: `color: ${color.value}; background: ${bg.value}`,
          suggestion: 'Increase contrast to at least 3:1 for large text',
          autoFixAvailable: false,
        });
      }
    } else {
      if (!result.passesNormalText) {
        violations.push({
          ruleId: 'CC-001',
          severity: 'MUST',
          file: ctx.filePath,
          line: color.line,
          column: 0,
          message: `Text contrast ratio ${result.ratio}:1 is below 4.5:1 minimum (${selector})${modeLabel}`,
          snippet: `color: ${color.value}; background: ${bg.value}`,
          suggestion: 'Increase contrast to at least 4.5:1 for normal text',
          autoFixAvailable: false,
        });
      }
    }
  }

  // CC-003: Non-text UI element contrast (border, outline, fill, stroke)
  private checkNonTextContrast(
    selector: string,
    decls: Map<string, { value: string; line: number }>,
    ctx: AnalyzerContext,
    violations: Violation[],
    cssVars: { light: Map<string, string>; dark: Map<string, string> },
    isDarkMode: boolean,
  ): void {
    // Only check interactive selectors and SVG elements
    const isInteractive = INTERACTIVE_SELECTORS.some((s) => selector.includes(s));
    const isSvg = selector.includes('svg') || selector.includes('icon') || selector.includes('path') || selector.includes('circle');
    if (!isInteractive && !isSvg) return;

    const bg = decls.get('background-color') ?? decls.get('background');
    const bgVal = bg ? this.resolveVar(bg.value, cssVars, isDarkMode) : null;

    // Check border-color contrast
    const borderColor = decls.get('border-color') ?? decls.get('border');
    if (borderColor && bgVal) {
      const borderVal = this.resolveVar(borderColor.value, cssVars, isDarkMode);
      // Extract color from shorthand border (e.g., "1px solid #ccc")
      const colorPart = borderVal.split(/\s+/).find((p) => isCssColor(p));
      if (colorPart && isCssColor(bgVal)) {
        const result = calculateContrast(colorPart, bgVal);
        if (result && result.ratio < 3) {
          const modeLabel = isDarkMode ? ' (dark mode)' : '';
          violations.push({
            ruleId: 'CC-003', severity: 'MUST', file: ctx.filePath, line: borderColor.line, column: 0,
            message: `Border contrast ratio ${result.ratio}:1 is below 3:1 minimum for UI elements (${selector})${modeLabel}`,
            snippet: `border-color: ${borderColor.value}; background: ${bg?.value ?? 'unknown'}`,
            suggestion: 'Increase border contrast to at least 3:1 against adjacent background',
            autoFixAvailable: false,
          });
        }
      }
    }

    // Check outline-color contrast on focus
    const outlineColor = decls.get('outline-color') ?? decls.get('outline');
    if (outlineColor && selector.includes(':focus')) {
      const outlineVal = this.resolveVar(outlineColor.value, cssVars, isDarkMode);
      const colorPart = outlineVal.split(/\s+/).find((p) => isCssColor(p));
      if (colorPart) {
        // Check against white (#fff) and dark (#333) backgrounds as proxy
        const againstWhite = calculateContrast(colorPart, '#ffffff');
        if (againstWhite && againstWhite.ratio < 3) {
          const modeLabel = isDarkMode ? ' (dark mode)' : '';
          violations.push({
            ruleId: 'CC-003', severity: 'MUST', file: ctx.filePath, line: outlineColor.line, column: 0,
            message: `Focus outline contrast ratio ${againstWhite.ratio}:1 is below 3:1 minimum (${selector})${modeLabel}`,
            snippet: `outline: ${outlineColor.value}`,
            suggestion: 'Use a focus outline color with at least 3:1 contrast against the background',
            autoFixAvailable: false,
          });
        }
      }
    }

    // Check SVG fill/stroke contrast
    if (isSvg) {
      const fill = decls.get('fill');
      const stroke = decls.get('stroke');
      for (const [prop, decl] of [['fill', fill], ['stroke', stroke]] as const) {
        if (!decl) continue;
        const val = this.resolveVar(decl.value, cssVars, isDarkMode);
        if (!isCssColor(val) || val === 'none' || val === 'currentColor') continue;
        // Check against white background as proxy
        const result = calculateContrast(val, '#ffffff');
        if (result && result.ratio < 3) {
          const modeLabel = isDarkMode ? ' (dark mode)' : '';
          violations.push({
            ruleId: 'CC-003', severity: 'MUST', file: ctx.filePath, line: decl.line, column: 0,
            message: `SVG ${prop} contrast ratio ${result.ratio}:1 is below 3:1 minimum (${selector})${modeLabel}`,
            snippet: `${prop}: ${decl.value}`,
            suggestion: `Increase ${prop} color contrast to at least 3:1 against the background`,
            autoFixAvailable: false,
          });
        }
      }
    }
  }

  private checkFontSize(
    _selector: string,
    decls: Map<string, { value: string; line: number }>,
    ctx: AnalyzerContext,
    violations: Violation[],
  ): void {
    const fontSize = decls.get('font-size');
    if (!fontSize) return;

    const px = parseFontSize(fontSize.value);
    if (px !== null && px < 10) {
      violations.push({
        ruleId: 'TYP-002',
        severity: 'MUST',
        file: ctx.filePath,
        line: fontSize.line,
        column: 0,
        message: `font-size ${fontSize.value} is below 10px minimum`,
        snippet: `font-size: ${fontSize.value}`,
        suggestion: 'Increase font-size to at least 10px (12px recommended)',
        autoFixAvailable: true,
      });
    }
  }

  private checkInputFontSize(
    selector: string,
    decls: Map<string, { value: string; line: number }>,
    ctx: AnalyzerContext,
    violations: Violation[],
  ): void {
    const isInputSelector = ['input', 'select', 'textarea'].some(
      (s) => selector.includes(s),
    );
    if (!isInputSelector) return;

    const fontSize = decls.get('font-size');
    if (!fontSize) return;

    const px = parseFontSize(fontSize.value);
    if (px !== null && px < 16) {
      violations.push({
        ruleId: 'TYP-003',
        severity: 'SHOULD',
        file: ctx.filePath,
        line: fontSize.line,
        column: 0,
        message: `Form input font-size ${fontSize.value} is below 16px (may trigger iOS zoom)`,
        snippet: `font-size: ${fontSize.value}`,
        suggestion: 'Set font-size to at least 16px on form inputs to prevent iOS zoom',
        autoFixAvailable: true,
      });
    }
  }

  private checkFontWeight(
    _selector: string,
    decls: Map<string, { value: string; line: number }>,
    ctx: AnalyzerContext,
    violations: Violation[],
  ): void {
    const fontWeight = decls.get('font-weight');
    if (!fontWeight) return;

    const numWeight = parseInt(fontWeight.value);
    if (!isNaN(numWeight) && numWeight < 200 && numWeight > 0) {
      violations.push({
        ruleId: 'TYP-004',
        severity: 'SHOULD',
        file: ctx.filePath,
        line: fontWeight.line,
        column: 0,
        message: `font-weight ${fontWeight.value} is below 200 minimum`,
        snippet: `font-weight: ${fontWeight.value}`,
        suggestion: 'Use font-weight of 200 or higher for readability',
        autoFixAvailable: true,
      });
    }
  }

  private checkTextJustify(
    _selector: string,
    decls: Map<string, { value: string; line: number }>,
    ctx: AnalyzerContext,
    violations: Violation[],
  ): void {
    const textAlign = decls.get('text-align');
    if (!textAlign || textAlign.value !== 'justify') return;

    violations.push({
      ruleId: 'TYP-005',
      severity: 'SHOULD',
      file: ctx.filePath,
      line: textAlign.line,
      column: 0,
      message: 'Text is fully justified — can harm readability for dyslexic users',
      snippet: `text-align: justify`,
      suggestion: 'Use text-align: left (or right for RTL) instead of justify',
      autoFixAvailable: true,
    });
  }

  private checkItalicBlocks(
    selector: string,
    decls: Map<string, { value: string; line: number }>,
    ctx: AnalyzerContext,
    violations: Violation[],
  ): void {
    const fontStyle = decls.get('font-style');
    if (!fontStyle || fontStyle.value !== 'italic') return;

    const isBlockSelector = BLOCK_SELECTORS.some((s) => selector.includes(s));
    if (!isBlockSelector) return;

    violations.push({
      ruleId: 'TYP-006',
      severity: 'MUST',
      file: ctx.filePath,
      line: fontStyle.line,
      column: 0,
      message: `Italic styling on block-level element (${selector})`,
      snippet: `font-style: italic`,
      suggestion: 'Remove italic from large text blocks — use only for short emphasis',
      autoFixAvailable: true,
    });
  }

  private checkAllCaps(
    selector: string,
    decls: Map<string, { value: string; line: number }>,
    ctx: AnalyzerContext,
    violations: Violation[],
  ): void {
    const textTransform = decls.get('text-transform');
    if (!textTransform || textTransform.value !== 'uppercase') return;

    const isBlockSelector = BLOCK_SELECTORS.some((s) => selector.includes(s));
    if (!isBlockSelector) return;

    violations.push({
      ruleId: 'TYP-007',
      severity: 'MUST',
      file: ctx.filePath,
      line: textTransform.line,
      column: 0,
      message: `text-transform: uppercase on block-level element (${selector})`,
      snippet: `text-transform: uppercase`,
      suggestion: 'Remove uppercase from large text blocks — acceptable for logos/titles only',
      autoFixAvailable: true,
    });
  }

  private checkFocusOutline(
    selector: string,
    decls: Map<string, { value: string; line: number }>,
    ctx: AnalyzerContext,
    violations: Violation[],
  ): void {
    if (!selector.includes(':focus') && !selector.includes(':focus-visible')) return;

    const outline = decls.get('outline');
    if (!outline) return;

    const removesOutline =
      outline.value === 'none' || outline.value === '0' || outline.value === '0px';
    if (!removesOutline) return;

    const hasBoxShadow = decls.has('box-shadow');
    const hasBorder = decls.has('border') || decls.has('border-color');
    const hasOutlineAlternative = hasBoxShadow || hasBorder;

    if (!hasOutlineAlternative) {
      violations.push({
        ruleId: 'KF-002',
        severity: 'MUST',
        file: ctx.filePath,
        line: outline.line,
        column: 0,
        message: `Focus outline removed without replacement (${selector})`,
        snippet: `outline: ${outline.value}`,
        suggestion: 'Replace with visible focus indicator: outline: 2px solid currentColor; outline-offset: 2px',
        autoFixAvailable: true,
      });
    }
  }

  private checkTouchTargets(
    selector: string,
    decls: Map<string, { value: string; line: number }>,
    ctx: AnalyzerContext,
    violations: Violation[],
  ): void {
    const isInteractive = INTERACTIVE_SELECTORS.some((s) => selector.includes(s));
    if (!isInteractive) return;

    const checkDimension = (prop: string, minPx: number, ruleId: string, severity: 'MUST' | 'SHOULD') => {
      const decl = decls.get(prop);
      if (!decl) return;
      const px = parseFontSize(decl.value);
      if (px !== null && px < minPx) {
        violations.push({
          ruleId,
          severity,
          file: ctx.filePath,
          line: decl.line,
          column: 0,
          message: `Touch target ${prop}: ${decl.value} is below ${minPx}px minimum (${selector})`,
          snippet: `${prop}: ${decl.value}`,
          suggestion: `Set ${prop} to at least ${minPx}px`,
          autoFixAvailable: false,
        });
      }
    };

    for (const prop of ['width', 'height', 'min-width', 'min-height']) {
      checkDimension(prop, 24, 'TT-001', 'MUST');
    }
  }

  // KF-010: :focus used without :focus-visible
  private checkFocusVisible(
    selector: string,
    ctx: AnalyzerContext,
    violations: Violation[],
  ): void {
    if (/:focus\b/.test(selector) && !/:focus-visible/.test(selector) && !/:focus-within/.test(selector)) {
      // Check if there's a :focus-visible rule elsewhere in the file
      const focusVisibleSelector = selector.replace(/:focus\b/, ':focus-visible');
      if (!ctx.fileContent.includes(focusVisibleSelector)) {
        const lineNum = ctx.fileContent.slice(0, ctx.fileContent.indexOf(selector)).split('\n').length;
        violations.push({
          ruleId: 'KF-010',
          severity: 'SHOULD',
          file: ctx.filePath,
          line: lineNum,
          column: 0,
          message: `"${selector}" uses :focus without :focus-visible — focus rings show on mouse clicks too`,
          suggestion: 'Use :focus-visible instead of :focus for keyboard-only focus styling',
          autoFixAvailable: false,
        });
      }
    }
  }

  // RS-004: Animations without prefers-reduced-motion guard
  private checkReducedMotion(
    selector: string,
    decls: Map<string, { value: string; line: number }>,
    ctx: AnalyzerContext,
    violations: Violation[],
  ): void {
    const hasAnimation = decls.has('animation') || decls.has('animation-name') || decls.has('transition');
    if (!hasAnimation) return;

    // Check if this rule is inside a @media (prefers-reduced-motion) block
    const hasReducedMotionGuard = ctx.fileContent.includes('prefers-reduced-motion');
    // Check if the selector itself is inside a reduced-motion media query
    const animDecl = decls.get('animation') ?? decls.get('animation-name') ?? decls.get('transition');
    if (!animDecl) return;

    // Simple heuristic: if the file has no prefers-reduced-motion at all, flag it
    if (!hasReducedMotionGuard) {
      violations.push({
        ruleId: 'RS-004',
        severity: 'MUST',
        file: ctx.filePath,
        line: animDecl.line,
        column: 0,
        message: `Animation/transition on "${selector}" without prefers-reduced-motion guard`,
        suggestion: 'Add @media (prefers-reduced-motion: reduce) { ... } to disable or simplify this animation',
        autoFixAvailable: false,
      });
    }
  }
}
