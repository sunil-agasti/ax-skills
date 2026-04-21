import { Rule } from '../types.js';

export const mediaRules: Rule[] = [
  {
    id: 'MD-001',
    category: 'media',
    severity: 'MUST',
    standard: ['WCAG-2.1', 'WCAG-2.2'],
    title: 'Video elements must have captions',
    description:
      'Video elements must have synchronized captions via <track kind="captions"> or equivalent. Captions make video content accessible to deaf and hard-of-hearing users.',
    wcagCriteria: '1.2.2',
    applicableTo: ['html', 'jsx', 'tsx'],
    automatable: true,
    autoFixable: false,
  },
  {
    id: 'MD-002',
    category: 'media',
    severity: 'MUST',
    standard: ['WCAG-2.1', 'WCAG-2.2'],
    title: 'Audio elements must have captions or transcripts',
    description:
      'Audio elements must have a text transcript or synchronized captions. This makes audio content accessible to deaf and hard-of-hearing users.',
    wcagCriteria: '1.2.1',
    applicableTo: ['html', 'jsx', 'tsx'],
    automatable: true,
    autoFixable: false,
  },
];
