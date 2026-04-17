import { Rule } from '../types.js';

export const touchTargetRules: Rule[] = [
  {
    id: 'TT-001',
    category: 'touch-targets',
    severity: 'MUST',
    standard: ['WCAG-2.2', 'AA+-v4.1.1'],
    title: 'Minimum 24x24px touch target',
    description:
      'Touch targets must have sufficient size. 24px by 24px is the required minimum target size to help users who may have difficulty activating small controls.',
    wcagCriteria: '2.5.8',
    applicableTo: ['html', 'jsx', 'tsx', 'css', 'scss'],
    automatable: true,
    autoFixable: false,
  },
  {
    id: 'TT-002',
    category: 'touch-targets',
    severity: 'SHOULD',
    standard: ['Apple-HIG', 'AA+-v4.1.1'],
    title: 'Recommended 44x44px touch target',
    description: '44px by 44px is the recommended minimum target size per Apple HIG.',
    applicableTo: ['html', 'jsx', 'tsx', 'css', 'scss'],
    automatable: true,
    autoFixable: false,
  },
];
