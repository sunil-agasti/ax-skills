import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { getAllRules, getRulesByCategory, getRule, getRuleCategories } from '../rules/index.js';

export function registerRulesResources(server: McpServer): void {
  // Static resource: all rules
  server.resource('ax-rules-all', 'ax://rules/all', { description: 'Complete AX rules database (44 rules)' }, async () => {
    const rules = getAllRules();
    return {
      contents: [
        {
          uri: 'ax://rules/all',
          mimeType: 'application/json',
          text: JSON.stringify(rules, null, 2),
        },
      ],
    };
  });

  // One resource per category
  for (const category of getRuleCategories()) {
    const uri = `ax://rules/category/${category}`;
    server.resource(
      `ax-rules-${category}`,
      uri,
      { description: `AX rules for category: ${category}` },
      async () => {
        const rules = getRulesByCategory(category);
        return {
          contents: [
            {
              uri,
              mimeType: 'application/json',
              text: JSON.stringify(rules, null, 2),
            },
          ],
        };
      },
    );
  }
}
