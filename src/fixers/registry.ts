import { Violation } from '../rules/types.js';
import { EditOperation } from './types.js';

type FixerFn = (violation: Violation, fileContent: string) => EditOperation | null;

const fixerMap = new Map<string, FixerFn>();

export function registerFixer(ruleId: string, fixer: FixerFn): void {
  fixerMap.set(ruleId, fixer);
}

export function getFixer(ruleId: string): FixerFn | undefined {
  return fixerMap.get(ruleId);
}

export function hasFixerFor(ruleId: string): boolean {
  return fixerMap.has(ruleId);
}

// --- Register all fixers ---

// IM-001 / IM-003: Add alt text to images
registerFixer('IM-001', (v, content) => {
  const lines = content.split('\n');
  const line = lines[v.line - 1];
  if (!line) return null;

  // Find <img without alt
  const imgMatch = line.match(/<img\s/i) || line.match(/<Image\s/i);
  if (!imgMatch) return null;

  const insertPos = line.indexOf(imgMatch[0]) + imgMatch[0].length;
  const before = line.slice(0, insertPos);
  const after = line.slice(insertPos);

  return {
    ruleId: 'IM-001',
    line: v.line,
    column: insertPos,
    endLine: v.line,
    endColumn: insertPos,
    originalText: line,
    replacementText: `${before}alt="[TODO: describe image]" ${after}`,
    description: 'Add alt text placeholder to image',
  };
});

registerFixer('IM-003', (v, content) => {
  // Reuse IM-001 fixer
  const fixer = fixerMap.get('IM-001');
  return fixer ? fixer(v, content) : null;
});

// TYP-001: Remove <u> tags
registerFixer('TYP-001', (v, content) => {
  const lines = content.split('\n');
  const line = lines[v.line - 1];
  if (!line) return null;

  const fixed = line.replace(/<u>/gi, '<span>').replace(/<\/u>/gi, '</span>');
  if (fixed === line) return null;

  return {
    ruleId: 'TYP-001',
    line: v.line,
    column: 0,
    endLine: v.line,
    endColumn: line.length,
    originalText: line,
    replacementText: fixed,
    description: 'Replace <u> with <span>',
  };
});

// TYP-002: Fix font-size below 10px
registerFixer('TYP-002', (v, content) => {
  const lines = content.split('\n');
  const line = lines[v.line - 1];
  if (!line) return null;

  const fixed = line.replace(/font-size:\s*[\d.]+px/i, 'font-size: 10px');
  if (fixed === line) return null;

  return {
    ruleId: 'TYP-002',
    line: v.line,
    column: 0,
    endLine: v.line,
    endColumn: line.length,
    originalText: line,
    replacementText: fixed,
    description: 'Increase font-size to 10px minimum',
  };
});

// TYP-003: Fix input font-size below 16px
registerFixer('TYP-003', (v, content) => {
  const lines = content.split('\n');
  const line = lines[v.line - 1];
  if (!line) return null;

  const fixed = line.replace(/font-size:\s*[\d.]+px/i, 'font-size: 16px');
  if (fixed === line) return null;

  return {
    ruleId: 'TYP-003',
    line: v.line,
    column: 0,
    endLine: v.line,
    endColumn: line.length,
    originalText: line,
    replacementText: fixed,
    description: 'Increase input font-size to 16px',
  };
});

// TYP-004: Fix font-weight below 200
registerFixer('TYP-004', (v, content) => {
  const lines = content.split('\n');
  const line = lines[v.line - 1];
  if (!line) return null;

  const fixed = line.replace(/font-weight:\s*\d+/i, 'font-weight: 200');
  if (fixed === line) return null;

  return {
    ruleId: 'TYP-004',
    line: v.line,
    column: 0,
    endLine: v.line,
    endColumn: line.length,
    originalText: line,
    replacementText: fixed,
    description: 'Increase font-weight to 200',
  };
});

// TYP-005: Fix text-align: justify
registerFixer('TYP-005', (v, content) => {
  const lines = content.split('\n');
  const line = lines[v.line - 1];
  if (!line) return null;

  const fixed = line.replace(/text-align:\s*justify/i, 'text-align: left');
  if (fixed === line) return null;

  return {
    ruleId: 'TYP-005',
    line: v.line,
    column: 0,
    endLine: v.line,
    endColumn: line.length,
    originalText: line,
    replacementText: fixed,
    description: 'Change text-align from justify to left',
  };
});

// TYP-006: Remove italic from block elements
registerFixer('TYP-006', (v, content) => {
  const lines = content.split('\n');
  const line = lines[v.line - 1];
  if (!line) return null;

  const fixed = line.replace(/font-style:\s*italic/i, 'font-style: normal');
  if (fixed === line) return null;

  return {
    ruleId: 'TYP-006',
    line: v.line,
    column: 0,
    endLine: v.line,
    endColumn: line.length,
    originalText: line,
    replacementText: fixed,
    description: 'Remove italic from block element',
  };
});

// TYP-007: Remove uppercase from block elements
registerFixer('TYP-007', (v, content) => {
  const lines = content.split('\n');
  const line = lines[v.line - 1];
  if (!line) return null;

  const fixed = line.replace(/text-transform:\s*uppercase/i, 'text-transform: none');
  if (fixed === line) return null;

  return {
    ruleId: 'TYP-007',
    line: v.line,
    column: 0,
    endLine: v.line,
    endColumn: line.length,
    originalText: line,
    replacementText: fixed,
    description: 'Remove uppercase from block element',
  };
});

// KF-001: Add keyboard handler to clickable non-interactive elements
registerFixer('KF-001', (v, content) => {
  const lines = content.split('\n');
  const line = lines[v.line - 1];
  if (!line) return null;

  // Add tabIndex and onKeyDown before the closing >
  let fixed = line;
  if (line.includes('onClick') && !line.includes('onKeyDown')) {
    fixed = fixed.replace(
      /onClick/,
      'tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); /* handle click */ } }} onClick',
    );
  }
  if (fixed === line) return null;

  return {
    ruleId: 'KF-001',
    line: v.line,
    column: 0,
    endLine: v.line,
    endColumn: line.length,
    originalText: line,
    replacementText: fixed,
    description: 'Add tabIndex={0} and onKeyDown handler',
  };
});

// KF-002: Replace outline: none with visible focus indicator
registerFixer('KF-002', (v, content) => {
  const lines = content.split('\n');
  const line = lines[v.line - 1];
  if (!line) return null;

  const fixed = line.replace(
    /outline:\s*(none|0(px)?)/i,
    'outline: 2px solid currentColor; outline-offset: 2px',
  );
  if (fixed === line) return null;

  return {
    ruleId: 'KF-002',
    line: v.line,
    column: 0,
    endLine: v.line,
    endColumn: line.length,
    originalText: line,
    replacementText: fixed,
    description: 'Replace outline: none with visible focus indicator',
  };
});

// CC-004: Add underline to color-only links
registerFixer('CC-004', (v, content) => {
  const lines = content.split('\n');
  const line = lines[v.line - 1];
  if (!line) return null;

  const fixed = line.replace(/text-decoration:\s*none/i, 'text-decoration: underline');
  if (fixed === line) return null;

  return {
    ruleId: 'CC-004',
    line: v.line,
    column: 0,
    endLine: v.line,
    endColumn: line.length,
    originalText: line,
    replacementText: fixed,
    description: 'Add underline to link (was relying on color alone)',
  };
});

// HD-001: Fix heading level gaps
registerFixer('HD-001', (v, content) => {
  const lines = content.split('\n');
  const line = lines[v.line - 1];
  if (!line) return null;

  // Extract suggested level from suggestion
  const suggestedMatch = v.suggestion?.match(/h(\d)/);
  if (!suggestedMatch) return null;

  const fixed = line.replace(/<h[1-6]/i, `<h${suggestedMatch[1]}`).replace(/<\/h[1-6]>/i, `</h${suggestedMatch[1]}>`);
  if (fixed === line) return null;

  return {
    ruleId: 'HD-001',
    line: v.line,
    column: 0,
    endLine: v.line,
    endColumn: line.length,
    originalText: line,
    replacementText: fixed,
    description: `Fix heading level to h${suggestedMatch[1]}`,
  };
});

// HD-003: Change h1 to h2 in dialogs
registerFixer('HD-003', (v, content) => {
  const lines = content.split('\n');
  const line = lines[v.line - 1];
  if (!line) return null;

  const fixed = line.replace(/<h1/gi, '<h2').replace(/<\/h1>/gi, '</h2>');
  if (fixed === line) return null;

  return {
    ruleId: 'HD-003',
    line: v.line,
    column: 0,
    endLine: v.line,
    endColumn: line.length,
    originalText: line,
    replacementText: fixed,
    description: 'Change <h1> to <h2> inside dialog',
  };
});

// FM-001: Add aria-required to form fields
registerFixer('FM-001', (v, content) => {
  const lines = content.split('\n');
  const line = lines[v.line - 1];
  if (!line) return null;

  const tagMatch = line.match(/<(input|select|textarea)\s/i);
  if (!tagMatch) return null;

  const insertPos = line.indexOf(tagMatch[0]) + tagMatch[0].length;
  const before = line.slice(0, insertPos);
  const after = line.slice(insertPos);

  return {
    ruleId: 'FM-001',
    line: v.line,
    column: insertPos,
    endLine: v.line,
    endColumn: insertPos,
    originalText: line,
    replacementText: `${before}aria-required="true" ${after}`,
    description: 'Add aria-required="true" to form field',
  };
});

// IA-006: Remove orientation lock
registerFixer('IA-006', (v, content) => {
  const lines = content.split('\n');
  const line = lines[v.line - 1];
  if (!line) return null;

  // Remove orientation from viewport content
  const fixed = line.replace(/,?\s*orientation\s*=\s*[^,"]*/gi, '');
  if (fixed === line) return null;

  return {
    ruleId: 'IA-006',
    line: v.line,
    column: 0,
    endLine: v.line,
    endColumn: line.length,
    originalText: line,
    replacementText: fixed,
    description: 'Remove orientation restriction from viewport',
  };
});

// KF-007: Add new window/tab warning to target="_blank" links
registerFixer('KF-007', (v, content) => {
  const lines = content.split('\n');
  const line = lines[v.line - 1];
  if (!line) return null;

  let fixed = line;

  // JSX: add aria-label with warning
  if (line.includes('target="_blank"') || line.includes('target={"_blank"}')) {
    const ariaMatch = line.match(/aria-label\s*=\s*["']([^"']*)["']/);
    if (ariaMatch) {
      // Append to existing aria-label
      fixed = line.replace(ariaMatch[0], `aria-label="${ariaMatch[1]} (opens in new tab)"`);
    } else {
      // Add aria-label before target
      fixed = line.replace(
        /target\s*=\s*["'{]_blank["'}]/,
        (m) => `aria-label="[TODO: link text] (opens in new tab)" ${m}`,
      );
    }
  }

  if (fixed === line) return null;

  return {
    ruleId: 'KF-007',
    line: v.line,
    column: 0,
    endLine: v.line,
    endColumn: line.length,
    originalText: line,
    replacementText: fixed,
    description: 'Add "(opens in new tab)" warning to link',
  };
});
