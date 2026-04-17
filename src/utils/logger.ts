// Logger that writes to stderr (stdout is reserved for MCP protocol)
export function log(message: string): void {
  process.stderr.write(`[ax-mcp] ${message}\n`);
}

export function logError(message: string, error?: unknown): void {
  const errMsg = error instanceof Error ? error.message : String(error ?? '');
  process.stderr.write(`[ax-mcp ERROR] ${message}${errMsg ? ': ' + errMsg : ''}\n`);
}
