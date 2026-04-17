import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { registerAuditTool } from './tools/ax-audit.js';
import { registerAuditFileTool } from './tools/ax-audit-file.js';
import { registerFixTool } from './tools/ax-fix.js';
import { registerRulesTool } from './tools/ax-rules.js';
import { registerSyncRulesTool } from './tools/ax-sync-rules.js';
import { registerRulesResources } from './resources/rules-resource.js';
import { registerAuditPrompt } from './prompts/audit-prompt.js';

export function registerAll(server: McpServer): void {
  // Tools
  registerAuditTool(server);
  registerAuditFileTool(server);
  registerFixTool(server);
  registerRulesTool(server);
  registerSyncRulesTool(server);

  // Resources
  registerRulesResources(server);

  // Prompts
  registerAuditPrompt(server);
}
