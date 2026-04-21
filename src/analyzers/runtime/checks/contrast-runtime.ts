/**
 * Runtime contrast checker — injects into the page to get real computed colors.
 * Walks every text node, gets computed foreground color, walks ancestor chain
 * to composite the effective background color, then calculates WCAG contrast.
 */

import type { Page } from '@playwright/test';
import { Violation } from '../../../rules/types.js';
import { calculateContrast } from '../../../utils/color.js';

interface ElementContrastData {
  selector: string;
  text: string;
  color: string;
  backgroundColor: string;
  fontSize: string;
  fontWeight: string;
  line: number;
}

/** Injected into the page via page.evaluate() */
const EXTRACTION_SCRIPT = `
(() => {
  const results = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
  let node;
  while ((node = walker.nextNode())) {
    const text = node.textContent.trim();
    if (!text || text.length < 1) continue;

    const el = node.parentElement;
    if (!el) continue;

    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') continue;

    // Get foreground color
    const color = style.color;

    // Walk ancestor chain to find effective background color
    let bgColor = 'rgba(0, 0, 0, 0)';
    let current = el;
    while (current) {
      const bg = window.getComputedStyle(current).backgroundColor;
      if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') {
        bgColor = bg;
        break;
      }
      current = current.parentElement;
    }
    // Default to white if no background found
    if (bgColor === 'rgba(0, 0, 0, 0)') bgColor = 'rgb(255, 255, 255)';

    // Build a useful selector
    const id = el.id ? '#' + el.id : '';
    const cls = el.className && typeof el.className === 'string'
      ? '.' + el.className.trim().split(/\\s+/).slice(0, 2).join('.')
      : '';
    const selector = el.tagName.toLowerCase() + id + cls;

    results.push({
      selector,
      text: text.slice(0, 50),
      color,
      backgroundColor: bgColor,
      fontSize: style.fontSize,
      fontWeight: style.fontWeight,
    });
  }
  return results;
})()
`;

export async function checkContrast(
  page: Page,
  filePath: string,
  colorScheme: 'light' | 'dark',
): Promise<Violation[]> {
  const violations: Violation[] = [];

  let elements: ElementContrastData[];
  try {
    elements = await page.evaluate(EXTRACTION_SCRIPT) as ElementContrastData[];
  } catch {
    return violations;
  }

  const seen = new Set<string>();

  for (const el of elements) {
    const result = calculateContrast(el.color, el.backgroundColor);
    if (!result) continue;

    // Determine if large text
    const fontSizePx = parseFloat(el.fontSize);
    const fontWeight = parseInt(el.fontWeight) || 400;
    const isBold = fontWeight >= 700;
    const isLargeText = fontSizePx >= 24 || (fontSizePx >= 18.66 && isBold);

    const minRatio = isLargeText ? 3.0 : 4.5;
    const ruleId = isLargeText ? 'CC-002' : 'CC-001';

    if (result.ratio < minRatio) {
      const key = `${ruleId}:${el.selector}:${el.color}:${el.backgroundColor}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const modeLabel = colorScheme === 'dark' ? ' (dark mode)' : '';
      violations.push({
        ruleId,
        severity: 'MUST',
        file: filePath,
        line: 1,
        column: 0,
        message: `${isLargeText ? 'Large' : 'Normal'} text contrast ${result.ratio.toFixed(2)}:1 is below ${minRatio}:1 minimum${modeLabel}`,
        snippet: `"${el.text}" — ${el.selector} — fg:${el.color} bg:${el.backgroundColor}`,
        suggestion: `Increase contrast ratio to at least ${minRatio}:1`,
        autoFixAvailable: false,
      });
    }
  }

  // Non-text UI elements (CC-003): check borders, icons, form controls
  try {
    const uiElements = await page.evaluate(`
      (() => {
        const results = [];
        const elements = document.querySelectorAll('button, input, select, textarea, [role="button"], [role="checkbox"], [role="radio"], svg');
        for (const el of elements) {
          const style = window.getComputedStyle(el);
          if (style.display === 'none' || style.visibility === 'hidden') continue;
          const borderColor = style.borderColor;
          const bgColor = style.backgroundColor;
          let parentBg = 'rgb(255, 255, 255)';
          let current = el.parentElement;
          while (current) {
            const bg = window.getComputedStyle(current).backgroundColor;
            if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') {
              parentBg = bg;
              break;
            }
            current = current.parentElement;
          }
          const selector = el.tagName.toLowerCase() + (el.id ? '#' + el.id : '');
          results.push({ selector, borderColor, backgroundColor: bgColor, parentBg });
        }
        return results;
      })()
    `) as { selector: string; borderColor: string; backgroundColor: string; parentBg: string }[];

    for (const el of uiElements) {
      if (el.borderColor && el.borderColor !== 'rgba(0, 0, 0, 0)') {
        const result = calculateContrast(el.borderColor, el.parentBg);
        if (result && result.ratio < 3.0) {
          const key = `CC-003:${el.selector}:${el.borderColor}`;
          if (!seen.has(key)) {
            seen.add(key);
            const modeLabel = colorScheme === 'dark' ? ' (dark mode)' : '';
            violations.push({
              ruleId: 'CC-003',
              severity: 'MUST',
              file: filePath,
              line: 1,
              column: 0,
              message: `UI element border contrast ${result.ratio.toFixed(2)}:1 is below 3:1 minimum${modeLabel}`,
              snippet: `${el.selector} — border:${el.borderColor} bg:${el.parentBg}`,
              suggestion: 'Increase border contrast ratio to at least 3:1',
              autoFixAvailable: false,
            });
          }
        }
      }
    }
  } catch {
    // Non-text contrast check is best-effort
  }

  return violations;
}
