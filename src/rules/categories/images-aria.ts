import { Rule } from '../types.js';

export const imagesAriaRules: Rule[] = [
  {
    id: 'IM-001',
    category: 'images-aria',
    severity: 'MUST',
    standard: ['WCAG-2.1', 'AA+-v4.1.1'],
    title: 'Functional images need programmatic labels',
    description:
      'Images that convey information or serve as interactive controls must have programmatic labels (alt text, aria-label, or aria-labelledby).',
    wcagCriteria: '1.1.1',
    applicableTo: ['html', 'jsx', 'tsx'],
    automatable: true,
    autoFixable: true,
  },
  {
    id: 'IM-002',
    category: 'images-aria',
    severity: 'MUST',
    standard: ['AA+-v4.1.1'],
    title: 'Unique label values for repeated visuals',
    description:
      'Controls with repeated visual labels must have unique accessible label values to distinguish them for assistive technology users.',
    applicableTo: ['html', 'jsx', 'tsx'],
    automatable: true,
    autoFixable: false,
  },
  {
    id: 'IM-003',
    category: 'images-aria',
    severity: 'MUST',
    standard: ['WCAG-2.1', 'AA+-v4.1.1'],
    title: 'Alt text for informative images',
    description:
      'All informative images must have descriptive alt text. Decorative images should have empty alt="" to be ignored by screen readers.',
    wcagCriteria: '1.1.1',
    applicableTo: ['html', 'jsx', 'tsx'],
    automatable: true,
    autoFixable: true,
  },
];
