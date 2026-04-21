import { Rule, RuleCategory, Severity } from './types.js';
import { colorContrastRules } from './categories/color-contrast.js';
import { typographyRules } from './categories/typography.js';
import { informationArchRules } from './categories/information-arch.js';
import { keyboardFocusRules } from './categories/keyboard-focus.js';
import { touchTargetRules } from './categories/touch-targets.js';
import { headingRules } from './categories/headings.js';
import { formsModalsRules } from './categories/forms-modals.js';
import { imagesAriaRules } from './categories/images-aria.js';
import { responsivenessRules } from './categories/responsiveness.js';
import { ariaRules } from './categories/aria.js';
import { listsTablesRules } from './categories/lists-tables.js';
import { deprecatedRules } from './categories/deprecated.js';
import { mediaRules } from './categories/media.js';

const ALL_RULES: Rule[] = [
  ...colorContrastRules,
  ...typographyRules,
  ...informationArchRules,
  ...keyboardFocusRules,
  ...touchTargetRules,
  ...headingRules,
  ...formsModalsRules,
  ...imagesAriaRules,
  ...responsivenessRules,
  ...ariaRules,
  ...listsTablesRules,
  ...deprecatedRules,
  ...mediaRules,
];

export function getAllRules(): Rule[] {
  return ALL_RULES;
}

export function getRule(id: string): Rule | undefined {
  return ALL_RULES.find((r) => r.id === id);
}

export function getRulesByCategory(category: RuleCategory): Rule[] {
  return ALL_RULES.filter((r) => r.category === category);
}

export function getRulesBySeverity(severity: Severity): Rule[] {
  return ALL_RULES.filter((r) => r.severity === severity);
}

export function getAutomatableRules(): Rule[] {
  return ALL_RULES.filter((r) => r.automatable);
}

export function getAutoFixableRules(): Rule[] {
  return ALL_RULES.filter((r) => r.autoFixable);
}

export function getRuleCategories(): RuleCategory[] {
  return [...new Set(ALL_RULES.map((r) => r.category))];
}
