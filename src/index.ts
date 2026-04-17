import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { registerAll } from './server.js';
import { log, logError } from './utils/logger.js';

async function main() {
  const server = new McpServer({
    name: 'ax-mcp',
    version: '1.0.0',
  });

  registerAll(server);

  const transport = new StdioServerTransport();
  await server.connect(transport);
  log('ax-mcp server started on stdio');
}

main().catch((error) => {
  logError('Fatal error starting ax-mcp', error);
  process.exit(1);
});
