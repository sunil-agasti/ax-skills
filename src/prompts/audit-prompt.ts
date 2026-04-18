import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { getAllRules } from '../rules/index.js';

export function registerAuditPrompt(server: McpServer): void {
  server.prompt(
    'ax-audit-context',
    'Load the complete AX rules database and audit instructions into context',
    {},
    async () => {
      const rules = getAllRules();
      const rulesJson = JSON.stringify(rules, null, 2);

      return {
        messages: [
          {
            role: 'user',
            content: {
              type: 'text',
              text: `# AX Accessibility Audit Context

## Standards
- Apple AA+ Standard v4.1.1
- WCAG 2.1 / 2.2 (AA level)
- Apple Human Interface Guidelines (Accessibility)

## Severity Levels
- **MUST**: Hard requirement. Failure = accessibility barrier. Weight: 10 points deducted per violation.
- **SHOULD**: Strong recommendation. Weight: 4 points deducted per violation.
- **MAY**: Optional improvement. Weight: 1 point deducted per violation.

## Scoring
- File Score = max(0, 100 - sum(severity_weight * violations))
- Overall Score = weighted average across all files
- Category Score = max(0, 100 - sum(severity_weight * violations_in_category))

## Color Contrast Ratios
- Normal text (<18pt or <14pt bold): 4.5:1 minimum
- Large text (>=18pt or >=14pt bold): 3:1 minimum
- Non-text UI elements: 3:1 minimum

## Complete Rules Database (${rules.length} rules)

${rulesJson}

## Audit Workflow
1. Run ax_audit to get the overall project score and identify problem areas
2. The audit auto-generates an ax-report.html file in the project directory — tell the user about it and run \`open ax-report.html\` to open it in their browser
3. Review MUST violations first — these are accessibility barriers
4. Run ax_fix with dryRun=true to preview auto-fixes
5. Apply fixes with ax_fix dryRun=false after review
6. Re-audit to verify improvements`,
            },
          },
        ],
      };
    },
  );
}
