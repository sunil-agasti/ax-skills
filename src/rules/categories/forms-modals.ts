import { Rule } from '../types.js';

export const formsModalsRules: Rule[] = [
  {
    id: 'FM-001',
    category: 'forms-modals',
    severity: 'MUST',
    standard: ['WCAG-2.1', 'AA+-v4.1.1'],
    title: 'Required fields identifiable',
    description:
      'Required fields must be identifiable. Use required="required" on native fields and aria-required="true" on custom fields. Provide visual indication if necessary.',
    wcagCriteria: '3.3.2',
    applicableTo: ['html', 'jsx', 'tsx'],
    automatable: true,
    autoFixable: true,
  },
  {
    id: 'FM-002',
    category: 'forms-modals',
    severity: 'MUST',
    standard: ['WCAG-2.1', 'AA+-v4.1.1'],
    title: 'Focus moves into modal on open',
    description: 'When a modal/dialog opens, focus must move inside it. Focus should be placed on the first interactive element or the modal heading.',
    wcagCriteria: '2.4.3',
    applicableTo: ['html', 'jsx', 'tsx'],
    automatable: false,
    autoFixable: false,
  },
  {
    id: 'FM-003',
    category: 'forms-modals',
    severity: 'MUST',
    standard: ['WCAG-2.1', 'AA+-v4.1.1'],
    title: 'Focus returns to trigger on close',
    description: 'When a modal is closed, focus should return to the trigger element that opened it.',
    wcagCriteria: '2.4.3',
    applicableTo: ['html', 'jsx', 'tsx'],
    automatable: false,
    autoFixable: false,
  },
  {
    id: 'FM-004',
    category: 'forms-modals',
    severity: 'MUST',
    standard: ['WCAG-2.1', 'AA+-v4.1.1'],
    title: 'No focus trapping (browser toolbar accessible)',
    description:
      'Focus must remain within a modal dialog but user must still be able to access the browser toolbar. Do not fully trap focus.',
    wcagCriteria: '2.1.2',
    applicableTo: ['html', 'jsx', 'tsx'],
    automatable: false,
    autoFixable: false,
  },
];
