// Logger that writes to stderr
export function log(message: string): void {
  process.stderr.write(`[ax] ${message}\n`);
}

export function logError(message: string, error?: unknown): void {
  const errMsg = error instanceof Error ? error.message : String(error ?? '');
  process.stderr.write(`[ax ERROR] ${message}${errMsg ? ': ' + errMsg : ''}\n`);
}
