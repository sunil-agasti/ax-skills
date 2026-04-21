import { Rule } from '../types.js';

export const ariaRules: Rule[] = [
  {
    id: 'AR-001',
    category: 'aria',
    severity: 'MUST',
    standard: ['WCAG-2.1', 'WCAG-2.2'],
    title: 'ARIA roles must have required attributes',
    description:
      'Elements with ARIA roles must have all required ARIA attributes. For example, role="checkbox" requires aria-checked.',
    wcagCriteria: '4.1.2',
    applicableTo: ['html', 'jsx', 'tsx'],
    automatable: true,
    autoFixable: false,
  },
  {
    id: 'AR-002',
    category: 'aria',
    severity: 'SHOULD',
    standard: ['WCAG-2.1', 'WCAG-2.2'],
    title: 'No deprecated ARIA roles',
    description:
      'Deprecated ARIA roles (directory, doc-biblioentry, doc-biblioref) must not be used. Use current role equivalents instead.',
    wcagCriteria: '4.1.2',
    applicableTo: ['html', 'jsx', 'tsx'],
    automatable: true,
    autoFixable: false,
  },
  {
    id: 'AR-003',
    category: 'aria',
    severity: 'MUST',
    standard: ['WCAG-2.1', 'WCAG-2.2'],
    title: 'Dialog elements must have accessible names',
    description:
      'Dialog and alertdialog elements must have an accessible name via aria-label, aria-labelledby, or title attribute.',
    wcagCriteria: '4.1.2',
    applicableTo: ['html', 'jsx', 'tsx'],
    automatable: true,
    autoFixable: false,
  },
  {
    id: 'AR-004',
    category: 'aria',
    severity: 'SHOULD',
    standard: ['WCAG-2.1'],
    title: 'Proper use of aria-roledescription',
    description:
      'aria-roledescription should only be used on elements with an implicit or explicit role, and the value must be non-empty.',
    wcagCriteria: '4.1.2',
    applicableTo: ['html', 'jsx', 'tsx'],
    automatable: true,
    autoFixable: false,
  },
  {
    id: 'AR-005',
    category: 'aria',
    severity: 'MUST',
    standard: ['WCAG-2.1', 'WCAG-2.2'],
    title: 'Document body must not be aria-hidden',
    description:
      'The document body must not have aria-hidden="true" as this hides all content from assistive technologies.',
    wcagCriteria: '4.1.2',
    applicableTo: ['html', 'jsx', 'tsx'],
    automatable: true,
    autoFixable: true,
  },
  {
    id: 'AR-006',
    category: 'aria',
    severity: 'MUST',
    standard: ['WCAG-2.1', 'WCAG-2.2'],
    title: 'ARIA role values must be valid',
    description:
      'All role attribute values must be valid WAI-ARIA roles. Invalid roles are ignored by assistive technologies.',
    wcagCriteria: '4.1.2',
    applicableTo: ['html', 'jsx', 'tsx'],
    automatable: true,
    autoFixable: false,
  },
];
