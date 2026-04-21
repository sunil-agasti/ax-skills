import fg from 'fast-glob';
import { readFile } from 'fs/promises';

const DEFAULT_INCLUDE = ['**/*.{html,htm,jsx,tsx,css,scss,less}'];
const DEFAULT_EXCLUDE = [
  '**/node_modules/**',
  '**/dist/**',
  '**/build/**',
  '**/target/**',
  '**/out/**',
  '**/output/**',
  '**/.next/**',
  '**/.nuxt/**',
  '**/.svelte-kit/**',
  '**/.git/**',
  '**/coverage/**',
  '**/*.min.css',
  '**/*.min.js',
  '**/vendor/**',
  '**/third-party/**',
  '**/public/static/**',
  '**/__generated__/**',
  '**/.cache/**',
  '**/storybook-static/**',
  '**/*.test.*',
  '**/*.spec.*',
  '**/*.tests.*',
  '**/*.specs.*',
  '**/__tests__/**',
  '**/__test__/**',
  '**/__mocks__/**',
  '**/__snapshots__/**',
  '**/test/**',
  '**/tests/**',
  '**/e2e/**',
  '**/cypress/**',
  '**/playwright/**',
  '**/test-fixtures/**',
  '**/fixtures/**',
  '**/docs/**',
];

const MAX_FILE_SIZE = 500 * 1024; // 500KB

export interface DiscoveredFile {
  path: string;
  content: string;
}

export async function discoverFiles(
  projectPath: string,
  includePatterns?: string[],
  excludePatterns?: string[],
  maxFiles?: number,
): Promise<string[]> {
  const patterns = includePatterns?.length ? includePatterns : DEFAULT_INCLUDE;
  const ignore = excludePatterns?.length ? excludePatterns : DEFAULT_EXCLUDE;
  const limit = maxFiles ?? 500;

  const files = await fg(patterns, {
    cwd: projectPath,
    absolute: true,
    ignore,
    onlyFiles: true,
    stats: false,
  });

  return files.slice(0, limit);
}

export async function readFileContent(filePath: string): Promise<string | null> {
  try {
    const { size } = await import('fs').then((fs) =>
      fs.promises.stat(filePath),
    );
    if (size > MAX_FILE_SIZE) return null;
    return await readFile(filePath, 'utf-8');
  } catch {
    return null;
  }
}
