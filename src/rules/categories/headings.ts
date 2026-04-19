import { Rule } from '../types.js';

export const headingRules: Rule[] = [
  {
    id: 'HD-001',
    category: 'headings',
    severity: 'MUST',
    standard: ['WCAG-2.1', 'AA+-v4.1.1'],
    title: 'Sequential heading order',
    description:
      'Headings must be used in a logical, sequential order. Do not skip levels (e.g., h2 can follow h1, but h3 cannot follow h1 directly).',
    wcagCriteria: '1.3.1',
    applicableTo: ['html', 'jsx', 'tsx'],
    automatable: true,
    autoFixable: true,
  },
  {
    id: 'HD-002',
    category: 'headings',
    severity: 'SHOULD',
    standard: ['AA+-v4.1.1'],
    title: 'Content below headings',
    description: 'Content should appear below a heading. Empty headings with no following content reduce semantic value.',
    applicableTo: ['html', 'jsx', 'tsx'],
    automatable: true,
    autoFixable: false,
  },
  {
    id: 'HD-003',
    category: 'headings',
    severity: 'SHOULD',
    standard: ['AA+-v4.1.1'],
    title: 'Modal headings start at h2',
    description:
      'Heading structures within a modal/dialog must begin with an h2 heading. If no visual heading, use aria-label on the role="dialog" container.',
    applicableTo: ['html', 'jsx', 'tsx'],
    automatable: true,
    autoFixable: true,
  },
  {
    id: 'HD-004',
    category: 'headings',
    severity: 'SHOULD',
    standard: ['WCAG-2.1', 'AA+-v4.1.1'],
    title: 'Section titles must use semantic heading elements',
    description:
      'Visually styled headings (bold, large text) must use <h1>-<h6> or role="heading" instead of <div>, <span>, or <p> for screen reader navigation.',
    wcagCriteria: '1.3.1',
    applicableTo: ['html', 'jsx', 'tsx'],
    automatable: true,
    autoFixable: false,
  },
];
