/**
 * Per-page runtime analysis. Receives a Playwright page, runs all runtime checks,
 * returns violations. Used for both light and dark mode contexts.
 */

import type { Page } from '@playwright/test';
import { Violation } from '../../rules/types.js';
import { checkContrast } from './checks/contrast-runtime.js';

export async function analyzePage(
  page: Page,
  filePath: string,
  colorScheme: 'light' | 'dark',
): Promise<Violation[]> {
  const violations: Violation[] = [];

  // Runtime contrast check (CC-001, CC-002, CC-003)
  const contrastViolations = await checkContrast(page, filePath, colorScheme);
  violations.push(...contrastViolations);

  // Focus indicator check (KF-002) — tab through interactive elements
  try {
    const focusViolations = await checkFocusIndicators(page, filePath, colorScheme);
    violations.push(...focusViolations);
  } catch { /* best effort */ }

  // Visibility check — hidden elements with aria content
  try {
    const visViolations = await checkVisibility(page, filePath, colorScheme);
    violations.push(...visViolations);
  } catch { /* best effort */ }

  // Scrollable region focusability (KF-012)
  try {
    const scrollViolations = await checkScrollableFocus(page, filePath, colorScheme);
    violations.push(...scrollViolations);
  } catch { /* best effort */ }

  return violations;
}

async function checkFocusIndicators(
  page: Page,
  filePath: string,
  colorScheme: 'light' | 'dark',
): Promise<Violation[]> {
  const violations: Violation[] = [];

  const results = await page.evaluate(`
    (() => {
      const interactive = document.querySelectorAll('a[href], button, input, select, textarea, [tabindex="0"]');
      const issues = [];
      for (const el of Array.from(interactive).slice(0, 20)) {
        el.focus();
        const style = window.getComputedStyle(el);
        const outline = style.outlineStyle;
        const outlineWidth = parseFloat(style.outlineWidth) || 0;
        const boxShadow = style.boxShadow;
        const hasVisibleFocus = (outline !== 'none' && outlineWidth > 0) ||
          (boxShadow && boxShadow !== 'none');
        if (!hasVisibleFocus) {
          const selector = el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') +
            (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\\s+/)[0] : '');
          issues.push({ selector, tag: el.tagName.toLowerCase() });
        }
      }
      return issues;
    })()
  `) as { selector: string; tag: string }[];

  for (const r of results) {
    const modeLabel = colorScheme === 'dark' ? ' (dark mode)' : '';
    violations.push({
      ruleId: 'KF-002',
      severity: 'MUST',
      file: filePath,
      line: 1,
      column: 0,
      message: `No visible focus indicator on <${r.tag}>${modeLabel}`,
      snippet: r.selector,
      suggestion: 'Add outline, box-shadow, or other visible focus style',
      autoFixAvailable: false,
    });
  }

  return violations;
}

async function checkVisibility(
  page: Page,
  filePath: string,
  colorScheme: 'light' | 'dark',
): Promise<Violation[]> {
  const violations: Violation[] = [];

  const results = await page.evaluate(`
    (() => {
      const issues = [];
      const ariaHiddenEls = document.querySelectorAll('[aria-hidden="true"]');
      for (const el of ariaHiddenEls) {
        const focusable = el.querySelectorAll('a[href], button, input, select, textarea, [tabindex]');
        if (focusable.length > 0) {
          const selector = el.tagName.toLowerCase() + (el.id ? '#' + el.id : '');
          issues.push({ selector, count: focusable.length });
        }
      }
      return issues;
    })()
  `) as { selector: string; count: number }[];

  for (const r of results) {
    const modeLabel = colorScheme === 'dark' ? ' (dark mode)' : '';
    violations.push({
      ruleId: 'IM-006',
      severity: 'MUST',
      file: filePath,
      line: 1,
      column: 0,
      message: `aria-hidden element contains ${r.count} focusable child(ren)${modeLabel}`,
      snippet: r.selector,
      suggestion: 'Remove aria-hidden or move interactive elements outside',
      autoFixAvailable: false,
    });
  }

  return violations;
}

async function checkScrollableFocus(
  page: Page,
  filePath: string,
  colorScheme: 'light' | 'dark',
): Promise<Violation[]> {
  const violations: Violation[] = [];

  const results = await page.evaluate(`
    (() => {
      const issues = [];
      const allElements = document.querySelectorAll('*');
      for (const el of allElements) {
        const style = window.getComputedStyle(el);
        const isScrollable = (el.scrollHeight > el.clientHeight && (style.overflowY === 'scroll' || style.overflowY === 'auto')) ||
          (el.scrollWidth > el.clientWidth && (style.overflowX === 'scroll' || style.overflowX === 'auto'));
        if (isScrollable) {
          const tabIndex = el.getAttribute('tabindex');
          const isNativelyFocusable = ['A', 'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA'].includes(el.tagName);
          if (!isNativelyFocusable && tabIndex === null) {
            const selector = el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') +
              (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\\s+/)[0] : '');
            issues.push({ selector });
          }
        }
      }
      return issues;
    })()
  `) as { selector: string }[];

  for (const r of results) {
    const modeLabel = colorScheme === 'dark' ? ' (dark mode)' : '';
    violations.push({
      ruleId: 'KF-001',
      severity: 'MUST',
      file: filePath,
      line: 1,
      column: 0,
      message: `Scrollable region is not keyboard accessible${modeLabel}`,
      snippet: r.selector,
      suggestion: 'Add tabindex="0" to make the scrollable region focusable',
      autoFixAvailable: false,
    });
  }

  return violations;
}
