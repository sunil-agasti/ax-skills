import { Rule } from '../types.js';

export const responsivenessRules: Rule[] = [
  {
    id: 'RS-001',
    category: 'responsiveness',
    severity: 'MUST',
    standard: ['WCAG-2.1', 'AA+-v4.1.1'],
    title: 'No layout break at 200% text zoom',
    description:
      'Layout must not break at 200% text-only zoom. Elements must not clip or overlap. Check with Option-Command-Plus on macOS.',
    wcagCriteria: '1.4.4',
    applicableTo: ['css', 'scss', 'less', 'html', 'jsx', 'tsx'],
    automatable: false,
    autoFixable: false,
  },
  {
    id: 'RS-002',
    category: 'responsiveness',
    severity: 'MUST',
    standard: ['WCAG-2.1', 'AA+-v4.1.1'],
    title: 'No 2D scrolling on overflow',
    description: 'Content must not require two-dimensional scrolling to explore overflow content at 200% zoom.',
    wcagCriteria: '1.4.10',
    applicableTo: ['css', 'scss', 'less', 'html', 'jsx', 'tsx'],
    automatable: false,
    autoFixable: false,
  },
  {
    id: 'RS-003',
    category: 'responsiveness',
    severity: 'MUST',
    standard: ['WCAG-2.1', 'AA+-v4.1.1'],
    title: 'Content responsive at 400% zoom',
    description:
      'Content must be responsive for small viewport sizes. Without scrolling in two dimensions, content must be comprehensible at 400% browser zoom.',
    wcagCriteria: '1.4.10',
    applicableTo: ['css', 'scss', 'less'],
    automatable: false,
    autoFixable: false,
  },
];
