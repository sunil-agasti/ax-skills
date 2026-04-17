import { Rule } from '../types.js';

export const colorContrastRules: Rule[] = [
  {
    id: 'CC-001',
    category: 'color-contrast',
    severity: 'MUST',
    standard: ['WCAG-2.1', 'AA+-v4.1.1'],
    title: 'Normal text contrast >= 4.5:1',
    description:
      'Text and background colors must have sufficient contrast. Text smaller than 18pt (24px) or 14pt bold (18.7px bold) must have a contrast ratio of at least 4.5:1.',
    wcagCriteria: '1.4.3',
    applicableTo: ['css', 'scss', 'less', 'html', 'jsx', 'tsx'],
    automatable: true,
    autoFixable: false,
  },
  {
    id: 'CC-002',
    category: 'color-contrast',
    severity: 'MUST',
    standard: ['WCAG-2.1', 'AA+-v4.1.1'],
    title: 'Large text contrast >= 3:1',
    description:
      'Large text (18pt/24px or larger, or 14pt/18.7px bold or larger) must have a contrast ratio of at least 3:1.',
    wcagCriteria: '1.4.3',
    applicableTo: ['css', 'scss', 'less', 'html', 'jsx', 'tsx'],
    automatable: true,
    autoFixable: false,
  },
  {
    id: 'CC-003',
    category: 'color-contrast',
    severity: 'MUST',
    standard: ['WCAG-2.1', 'AA+-v4.1.1'],
    title: 'Non-text UI element contrast >= 3:1',
    description:
      'Non-text user interface elements like informative graphics/icons and border outlines of interactive controls must have a contrast ratio of at least 3:1.',
    wcagCriteria: '1.4.11',
    applicableTo: ['css', 'scss', 'less', 'html', 'jsx', 'tsx'],
    automatable: true,
    autoFixable: false,
  },
  {
    id: 'CC-004',
    category: 'color-contrast',
    severity: 'MUST',
    standard: ['WCAG-2.1', 'AA+-v4.1.1'],
    title: 'No color-alone information conveyance',
    description:
      'Color must not be the sole means of conveying information. Links, buttons, errors, and states must be distinguishable by non-color cues such as underlines, icons, or text labels.',
    wcagCriteria: '1.4.1',
    applicableTo: ['html', 'jsx', 'tsx', 'css', 'scss'],
    automatable: true,
    autoFixable: true,
  },
];
