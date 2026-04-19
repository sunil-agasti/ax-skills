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
  {
    id: 'IM-004',
    category: 'images-aria',
    severity: 'MUST',
    standard: ['WCAG-2.1', 'AA+-v4.1.1'],
    title: 'Decorative images must be hidden from assistive technology',
    description:
      'Decorative images (icons, tick marks, separators) must use alt="" and/or aria-hidden="true" or role="presentation" to be hidden from screen readers.',
    wcagCriteria: '1.1.1',
    applicableTo: ['html', 'jsx', 'tsx'],
    automatable: true,
    autoFixable: true,
  },
  {
    id: 'IM-005',
    category: 'images-aria',
    severity: 'SHOULD',
    standard: ['AA+-v4.1.1'],
    title: 'Alt text and aria-label must not be in ALL CAPS',
    description:
      'Screen readers may spell out ALL CAPS text letter by letter. Use sentence case or title case instead (e.g., "Passed" not "PASSED").',
    applicableTo: ['html', 'jsx', 'tsx'],
    automatable: true,
    autoFixable: true,
  },
  {
    id: 'IM-006',
    category: 'images-aria',
    severity: 'MUST',
    standard: ['WCAG-2.1', 'AA+-v4.1.1'],
    title: 'Interactive elements must not be hidden with aria-hidden',
    description:
      'Elements with aria-hidden="true" that contain interactive children (buttons, links, inputs) make those controls invisible to screen readers while still being visually present and clickable.',
    wcagCriteria: '4.1.2',
    applicableTo: ['html', 'jsx', 'tsx'],
    automatable: true,
    autoFixable: true,
  },
];
