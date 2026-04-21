import { Rule } from '../types.js';

export const deprecatedRules: Rule[] = [
  {
    id: 'DP-001',
    category: 'deprecated',
    severity: 'MUST',
    standard: ['WCAG-2.1', 'WCAG-2.2'],
    title: 'marquee element must not be used',
    description:
      'The <marquee> element is deprecated and creates moving content that cannot be paused. Use CSS animations with prefers-reduced-motion instead.',
    wcagCriteria: '2.2.2',
    applicableTo: ['html', 'jsx', 'tsx'],
    automatable: true,
    autoFixable: false,
  },
  {
    id: 'DP-002',
    category: 'deprecated',
    severity: 'MUST',
    standard: ['WCAG-2.1', 'WCAG-2.2'],
    title: 'blink element must not be used',
    description:
      'The <blink> element is deprecated and creates flashing content that can trigger seizures. Remove it entirely.',
    wcagCriteria: '2.3.1',
    applicableTo: ['html', 'jsx', 'tsx'],
    automatable: true,
    autoFixable: true,
  },
];
