import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { getAllRules, getRulesByCategory, getRulesBySeverity, getAutoFixableRules } from '../rules/index.js';
import { ok } from './helpers.js';
import type { RuleCategory, Severity } from '../rules/types.js';

export function registerRulesTool(server: McpServer): void {
  server.tool(
    'ax_rules',
    'List all accessibility rules with their IDs, severity, category, and auto-fix status',
    {
      category: z.string().optional().describe('Filter by category (e.g., "typography", "color-contrast")'),
      severity: z.enum(['MUST', 'SHOULD', 'MAY']).optional().describe('Filter by severity level'),
      autoFixableOnly: z.boolean().optional().describe('Only show rules that can be auto-fixed'),
    },
    async ({ category, severity, autoFixableOnly }) => {
      let rules = getAllRules();

      if (category) {
        rules = rules.filter((r) => r.category === category);
      }
      if (severity) {
        rules = rules.filter((r) => r.severity === severity);
      }
      if (autoFixableOnly) {
        rules = rules.filter((r) => r.autoFixable);
      }

      const summary = rules.map((r) => ({
        id: r.id,
        severity: r.severity,
        category: r.category,
        title: r.title,
        autoFixable: r.autoFixable,
        standard: r.standard,
        wcagCriteria: r.wcagCriteria,
      }));

      return ok({
        totalRules: summary.length,
        rules: summary,
      });
    },
  );
}
