import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { ok, err } from './helpers.js';
import { log, logError } from '../utils/logger.js';

export function registerSyncRulesTool(server: McpServer): void {
  server.tool(
    'ax_sync_rules',
    'Sync latest accessibility rules from aa.apple.com. Fetches the latest AA+ Standard and merges with built-in rules.',
    {
      version: z.string().default('4.1.1').describe('AA+ Standard version to fetch'),
      authToken: z.string().optional().describe('Apple Floodgate auth token (if required)'),
    },
    async ({ version, authToken }) => {
      try {
        const url = `https://aa.apple.com/version/${version}/`;
        log(`Syncing rules from ${url}`);

        const headers: Record<string, string> = {
          Accept: 'text/html',
          'User-Agent': 'ax-mcp/1.0.0',
        };
        if (authToken) {
          headers['Cookie'] = `floodgate_token=${authToken}`;
          headers['Authorization'] = `Bearer ${authToken}`;
        }

        const response = await fetch(url, { headers });
        if (!response.ok) {
          return err(`Failed to fetch rules: ${response.status} ${response.statusText}. You may need to provide an authToken.`);
        }

        const html = await response.text();
        const rules = parseAAStandardHtml(html);

        if (rules.length === 0) {
          return ok({
            message: 'No rules could be parsed from the response. The page may require authentication.',
            suggestion: 'Try providing your Apple Floodgate auth token via the authToken parameter',
            rawContentLength: html.length,
          });
        }

        // Write cache
        const cacheDir = `${process.env.HOME}/.ax-mcp`;
        const cachePath = `${cacheDir}/rules-cache.json`;
        const { mkdirSync, writeFileSync } = await import('fs');
        mkdirSync(cacheDir, { recursive: true });
        writeFileSync(
          cachePath,
          JSON.stringify({ version, fetchedAt: new Date().toISOString(), rules }, null, 2),
        );

        log(`Synced ${rules.length} rules from AA+ Standard v${version}`);

        return ok({
          message: `Successfully synced ${rules.length} rules from AA+ Standard v${version}`,
          cachedAt: cachePath,
          rulesCount: rules.length,
          categories: [...new Set(rules.map((r: any) => r.category))],
        });
      } catch (e) {
        logError('Rule sync failed', e);
        return err(`Sync failed: ${e instanceof Error ? e.message : String(e)}`);
      }
    },
  );
}

interface ParsedRule {
  id: string;
  category: string;
  severity: string;
  title: string;
  description: string;
  platforms: string[];
}

function parseAAStandardHtml(html: string): ParsedRule[] {
  const rules: ParsedRule[] = [];

  // Extract sections by h2/h3 headings and rule patterns
  // AA+ Standard uses structured HTML with rule IDs in data attributes or consistent patterns
  const sectionPattern = /<h[23][^>]*>(.*?)<\/h[23]>/gi;
  const mustPattern = /\b(MUST|SHOULD|MAY)\b/g;
  const ruleBlockPattern = /<(?:li|p|div)[^>]*class="[^"]*rule[^"]*"[^>]*>([\s\S]*?)<\/(?:li|p|div)>/gi;

  let currentCategory = '';
  let ruleCounter = 0;

  // Try structured extraction first
  let match;
  while ((match = sectionPattern.exec(html)) !== null) {
    const heading = match[1].replace(/<[^>]+>/g, '').trim();
    if (heading.length > 2 && heading.length < 100) {
      currentCategory = heading.toLowerCase().replace(/\s+/g, '-');
    }
  }

  // Fallback: extract any text blocks with MUST/SHOULD/MAY
  const lines = html.replace(/<[^>]+>/g, '\n').split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.length < 10 || trimmed.length > 500) continue;

    const severityMatch = trimmed.match(/\b(MUST|SHOULD|MAY)\b/);
    if (severityMatch) {
      ruleCounter++;
      rules.push({
        id: `SYNC-${String(ruleCounter).padStart(3, '0')}`,
        category: currentCategory || 'general',
        severity: severityMatch[1],
        title: trimmed.slice(0, 80),
        description: trimmed,
        platforms: ['web'],
      });
    }
  }

  return rules;
}
