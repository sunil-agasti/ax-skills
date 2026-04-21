import { ProjectScore } from '../scoring/types.js';
import { Violation } from '../rules/types.js';
import { basename, relative } from 'path';

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function scoreColor(score: number): string {
  if (score >= 80) return '#22c55e';
  if (score >= 50) return '#eab308';
  return '#ef4444';
}

function severityBadge(severity: string): string {
  const colors: Record<string, string> = {
    MUST: '#ef4444',
    SHOULD: '#f97316',
    MAY: '#3b82f6',
  };
  const bg = colors[severity] ?? '#6b7280';
  return `<span style="display:inline-block;padding:2px 8px;border-radius:4px;background:${bg};color:#fff;font-size:12px;font-weight:600;">${severity}</span>`;
}

function scoreBar(score: number, label: string): string {
  const color = scoreColor(score);
  return `
    <div style="margin-bottom:8px;">
      <div style="display:flex;justify-content:space-between;margin-bottom:2px;">
        <span>${esc(label)}</span>
        <span style="font-weight:600;color:${color}">${score}/100</span>
      </div>
      <div style="background:#e5e7eb;border-radius:6px;height:10px;overflow:hidden;">
        <div style="background:${color};height:100%;width:${score}%;border-radius:6px;transition:width 0.3s;"></div>
      </div>
    </div>`;
}

function componentName(filePath: string): string {
  const base = basename(filePath);
  const name = base.replace(/\.(tsx|jsx|ts|js|css|scss|less|html|htm)$/, '');
  return name;
}

function shortFilePath(filePath: string, projectPath: string): string {
  const rel = relative(projectPath, filePath) || filePath;
  // Show last 2-3 path segments for context
  const parts = rel.split('/');
  if (parts.length <= 3) return rel;
  return '.../' + parts.slice(-3).join('/');
}

function fileTypeBadge(filePath: string): string {
  const ext = filePath.split('.').pop()?.toLowerCase() ?? '';
  const colors: Record<string, string> = {
    tsx: '#3178C6', jsx: '#f7df1e', ts: '#3178C6', js: '#f7df1e',
    css: '#264de4', scss: '#cd6799', less: '#1d365d',
    html: '#e34c26', htm: '#e34c26',
  };
  const bg = colors[ext] ?? '#6b7280';
  return `<span style="display:inline-block;padding:1px 6px;border-radius:3px;background:${bg};color:#fff;font-size:11px;font-weight:600;">.${ext}</span>`;
}

export function generateHtmlReport(
  score: ProjectScore,
  violations: Violation[],
  projectPath: string,
): string {
  const projectName = basename(projectPath);
  const date = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  // Group violations by file
  const violationsByFile = new Map<string, Violation[]>();
  for (const v of violations) {
    const list = violationsByFile.get(v.file) ?? [];
    list.push(v);
    violationsByFile.set(v.file, list);
  }

  // --- Header ---
  const overallColor = scoreColor(score.overallScore);
  const scoreLabel = score.overallScore >= 80 ? 'Passing' : score.overallScore >= 50 ? 'Needs Work' : 'Critical';
  const headerHtml = `
    <div style="text-align:center;padding:32px 0 24px;">
      <h1 style="margin:0;font-size:28px;color:#111827;">AX Accessibility Report</h1>
      <p style="color:#6b7280;margin:4px 0 0;">${esc(projectName)} &mdash; ${esc(date)}</p>
    </div>
    <div style="display:flex;gap:24px;justify-content:center;flex-wrap:wrap;margin-bottom:16px;">
      <div style="text-align:center;background:#fff;border-radius:12px;padding:24px 32px;box-shadow:0 1px 3px rgba(0,0,0,0.1);min-width:160px;">
        <div style="font-size:48px;font-weight:700;color:${overallColor};">${score.overallScore}<span style="font-size:20px;color:#9ca3af;">/100</span></div>
        <div style="color:${overallColor};font-size:14px;font-weight:600;">${scoreLabel}</div>
      </div>
      <div style="text-align:center;background:#fff;border-radius:12px;padding:24px 32px;box-shadow:0 1px 3px rgba(0,0,0,0.1);min-width:120px;">
        <div style="font-size:48px;font-weight:700;color:#111827;">${score.filesAnalyzed}</div>
        <div style="color:#6b7280;font-size:14px;">Files Analyzed</div>
      </div>
      <div style="text-align:center;background:#fff;border-radius:12px;padding:24px 32px;box-shadow:0 1px 3px rgba(0,0,0,0.1);min-width:120px;">
        <div style="font-size:48px;font-weight:700;color:#111827;">${score.totalViolations}</div>
        <div style="color:#6b7280;font-size:14px;">Violations</div>
      </div>
      <div style="text-align:center;background:#fff;border-radius:12px;padding:24px 32px;box-shadow:0 1px 3px rgba(0,0,0,0.1);min-width:120px;">
        <div style="font-size:48px;font-weight:700;color:#ef4444;">${score.criticalViolations}</div>
        <div style="color:#6b7280;font-size:14px;">Critical (MUST)</div>
      </div>
    </div>
    <div style="text-align:center;margin-bottom:32px;">
      <p style="color:#6b7280;font-size:13px;margin:0;">
        Score starts at 100. Each violation deducts points: <strong style="color:#ef4444;">MUST = -10</strong> &middot; <strong style="color:#f97316;">SHOULD = -4</strong> &middot; <strong style="color:#3b82f6;">MAY = -1</strong>
      </p>
      <p style="color:#6b7280;font-size:13px;margin:4px 0 0;">
        <span style="color:#22c55e;">&#9679; 80-100 Passing</span> &middot;
        <span style="color:#eab308;">&#9679; 50-79 Needs Work</span> &middot;
        <span style="color:#ef4444;">&#9679; 0-49 Critical</span>
      </p>
    </div>`;

  // --- Category Breakdown ---
  const categoryHtml = `
    <div style="background:#fff;border-radius:12px;padding:24px;box-shadow:0 1px 3px rgba(0,0,0,0.1);margin-bottom:32px;">
      <h2 style="margin:0 0 16px;font-size:20px;color:#111827;">Category Scores</h2>
      ${score.categoryScores
        .map((c) => {
          const name = c.category.replace(/-/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
          return scoreBar(c.score, `${name} (${c.violations} violation${c.violations !== 1 ? 's' : ''})`);
        })
        .join('')}
    </div>`;

  // --- Top Issues ---
  let topIssuesHtml = '';
  if (score.topIssues.length > 0) {
    // Build ruleId -> files map
    const ruleFiles = new Map<string, Set<string>>();
    for (const v of violations) {
      const set = ruleFiles.get(v.ruleId) ?? new Set();
      set.add(relative(projectPath, v.file) || v.file);
      ruleFiles.set(v.ruleId, set);
    }

    const rows = score.topIssues
      .map(
        (issue) => {
          const files = ruleFiles.get(issue.ruleId) ?? new Set();
          const fileList = [...files]
            .map((f) => {
              const name = componentName(f);
              return `<div style="margin-bottom:2px;"><span style="font-weight:600;color:#111827;font-size:13px;">${esc(name)}</span> <span style="font-family:monospace;font-size:11px;color:#9ca3af;">${esc(f)}</span></div>`;
            })
            .join('');
          return `
      <tr style="border-bottom:1px solid #f3f4f6;">
        <td style="padding:10px 12px;vertical-align:top;">${severityBadge(issue.severity)}</td>
        <td style="padding:10px 12px;font-family:monospace;font-size:13px;white-space:nowrap;vertical-align:top;">${esc(issue.ruleId)}</td>
        <td style="padding:10px 12px;vertical-align:top;">${esc(issue.message)}</td>
        <td style="padding:10px 12px;vertical-align:top;">${fileList}</td>
        <td style="padding:10px 12px;text-align:center;font-weight:600;vertical-align:top;">${issue.count}</td>
      </tr>`;
        },
      )
      .join('');

    topIssuesHtml = `
      <div style="background:#fff;border-radius:12px;padding:24px;box-shadow:0 1px 3px rgba(0,0,0,0.1);margin-bottom:32px;">
        <h2 style="margin:0 0 16px;font-size:20px;color:#111827;">Top Issues</h2>
        <table style="width:100%;border-collapse:collapse;">
          <thead>
            <tr style="border-bottom:2px solid #e5e7eb;">
              <th style="padding:8px 12px;text-align:left;font-size:13px;color:#6b7280;">Severity</th>
              <th style="padding:8px 12px;text-align:left;font-size:13px;color:#6b7280;">Rule</th>
              <th style="padding:8px 12px;text-align:left;font-size:13px;color:#6b7280;">Description</th>
              <th style="padding:8px 12px;text-align:left;font-size:13px;color:#6b7280;">Files</th>
              <th style="padding:8px 12px;text-align:center;font-size:13px;color:#6b7280;">Count</th>
            </tr>
          </thead>
          <tbody>
            ${rows}
          </tbody>
        </table>
      </div>`;
  }

  // --- File-by-File Report ---
  const fileEntries = score.fileScores.map((fs) => {
    const name = componentName(fs.filePath);
    const shortPath = shortFilePath(fs.filePath, projectPath);
    const fileViolations = violationsByFile.get(fs.filePath) ?? [];
    const fColor = scoreColor(fs.score);
    const typeBadge = fileTypeBadge(fs.filePath);

    const violationRows = fileViolations
      .sort((a, b) => a.line - b.line)
      .map(
        (v) => `
        <div style="border:1px solid #e5e7eb;border-radius:8px;padding:12px;margin-bottom:8px;">
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;flex-wrap:wrap;">
            ${severityBadge(v.severity)}
            <span style="font-family:monospace;font-size:13px;font-weight:600;color:#4b5563;">${esc(v.ruleId)}</span>
            <span style="color:#9ca3af;font-size:12px;">line ${v.line}:${v.column}</span>
            ${v.autoFixAvailable ? '<span style="display:inline-block;padding:2px 8px;border-radius:4px;background:#dcfce7;color:#166534;font-size:11px;font-weight:600;">AUTO-FIX</span>' : ''}
          </div>
          <div style="color:#374151;margin-bottom:6px;">${esc(v.message)}</div>
          ${v.snippet ? `<pre style="background:#f3f4f6;border-radius:6px;padding:8px 12px;font-size:12px;overflow-x:auto;margin:6px 0;">${esc(v.snippet)}</pre>` : ''}
          ${v.suggestion ? `<div style="color:#059669;font-size:13px;margin-top:4px;"><strong>Fix:</strong> ${esc(v.suggestion)}</div>` : ''}
        </div>`,
      )
      .join('');

    const open = fs.score < 80 ? ' open' : '';

    return `
      <details${open} style="background:#fff;border-radius:12px;box-shadow:0 1px 3px rgba(0,0,0,0.1);margin-bottom:12px;overflow:hidden;">
        <summary style="padding:16px 24px;cursor:pointer;display:flex;align-items:center;gap:12px;list-style:none;">
          <span style="font-size:14px;font-weight:700;color:${fColor};min-width:40px;">${fs.score}</span>
          <span style="flex:1;">
            ${typeBadge}
            <span style="font-weight:700;font-size:15px;color:#111827;margin-left:6px;">${esc(name)}</span>
            <span style="color:#9ca3af;font-size:12px;margin-left:8px;">${esc(shortPath)}</span>
          </span>
          <span style="color:#6b7280;font-size:13px;">
            ${fs.mustViolations ? `<span style="color:#ef4444;">${fs.mustViolations} MUST</span> ` : ''}
            ${fs.shouldViolations ? `<span style="color:#f97316;">${fs.shouldViolations} SHOULD</span> ` : ''}
            ${fs.mayViolations ? `<span style="color:#3b82f6;">${fs.mayViolations} MAY</span>` : ''}
            ${fs.violations === 0 ? '<span style="color:#22c55e;">Clean</span>' : ''}
          </span>
        </summary>
        <div style="padding:0 24px 16px;">
          ${fileViolations.length > 0 ? violationRows : '<p style="color:#22c55e;">No violations found.</p>'}
        </div>
      </details>`;
  });

  const filesHtml = `
    <div style="margin-bottom:32px;">
      <h2 style="margin:0 0 16px;font-size:20px;color:#111827;">File-by-File Report</h2>
      ${fileEntries.join('')}
    </div>`;

  // --- AX Team Checkpoint Coverage ---
  const checkpoints = [
    { id: 'QA-1', name: 'Focus outline visibility & contrast', rules: ['KF-002'] },
    { id: 'QA-2', name: 'Text color contrast (4.5:1 / 3:1)', rules: ['CC-001', 'CC-002'] },
    { id: 'QA-3', name: 'Non-text UI element contrast (3:1)', rules: ['CC-003'] },
    { id: 'QA-4', name: 'No color-alone information conveyance', rules: ['CC-004'] },
    { id: 'QA-5', name: 'Responsiveness at 200% text zoom', rules: ['RS-001', 'RS-002'] },
    { id: 'QA-6', name: 'Keyboard navigation & focus order', rules: ['KF-001', 'KF-002', 'KF-003', 'KF-004'] },
    { id: 'QA-7', name: 'Focus directed to new content', rules: ['KF-005'] },
    { id: 'QA-8', name: 'Page titles unique & descriptive', rules: ['IA-009'] },
    { id: 'QA-9', name: 'Touch targets sufficient size', rules: ['TT-001', 'TT-002'] },
    { id: 'T-1', name: 'Programmatic labels & unique labels', rules: ['IM-001', 'IM-002', 'IM-003'] },
    { id: 'T-2', name: 'Font-size minimum 10px', rules: ['TYP-002'] },
    { id: 'T-3', name: 'No all-caps large text blocks', rules: ['TYP-007'] },
    { id: 'T-4', name: 'Responsive at 400% zoom', rules: ['RS-003'] },
    { id: 'T-5', name: 'Interactive element state visible', rules: ['IA-010'] },
    { id: 'T-6', name: 'Heading order sequential', rules: ['HD-001', 'HD-002'] },
    { id: 'T-7', name: 'Modal headings start at h2', rules: ['HD-003'] },
    { id: 'T-8', name: 'Modal focus management', rules: ['FM-002', 'FM-003', 'FM-004'] },
    { id: 'T-9', name: 'New window warning for users', rules: ['KF-007'] },
    { id: 'T-10', name: 'Required fields identifiable', rules: ['FM-001'] },
  ];

  const violatedRules = new Set(violations.map((v) => v.ruleId));

  const checkpointRows = checkpoints
    .map((cp) => {
      const hasViolation = cp.rules.some((r) => violatedRules.has(r));
      const icon = hasViolation
        ? '<span style="color:#ef4444;font-size:18px;">&#10007;</span>'
        : '<span style="color:#22c55e;font-size:18px;">&#10003;</span>';
      const ruleLinks = cp.rules
        .map((r) => {
          const hit = violatedRules.has(r);
          return `<span style="font-family:monospace;font-size:12px;padding:2px 6px;border-radius:3px;background:${hit ? '#fef2f2' : '#f0fdf4'};color:${hit ? '#ef4444' : '#22c55e'};">${r}</span>`;
        })
        .join(' ');
      return `
        <tr style="border-bottom:1px solid #f3f4f6;">
          <td style="padding:8px 12px;text-align:center;">${icon}</td>
          <td style="padding:8px 12px;font-weight:600;font-size:13px;color:#6b7280;white-space:nowrap;">${esc(cp.id)}</td>
          <td style="padding:8px 12px;">${esc(cp.name)}</td>
          <td style="padding:8px 12px;">${ruleLinks}</td>
        </tr>`;
    })
    .join('');

  const passCount = checkpoints.filter((cp) => !cp.rules.some((r) => violatedRules.has(r))).length;

  const checkpointHtml = `
    <div style="background:#fff;border-radius:12px;padding:24px;box-shadow:0 1px 3px rgba(0,0,0,0.1);margin-bottom:32px;">
      <h2 style="margin:0 0 4px;font-size:20px;color:#111827;">AX Team Checkpoint Coverage</h2>
      <p style="margin:0 0 16px;color:#6b7280;font-size:14px;">${passCount}/${checkpoints.length} checkpoints passing</p>
      <table style="width:100%;border-collapse:collapse;">
        <thead>
          <tr style="border-bottom:2px solid #e5e7eb;">
            <th style="padding:8px 12px;width:40px;"></th>
            <th style="padding:8px 12px;text-align:left;font-size:13px;color:#6b7280;">ID</th>
            <th style="padding:8px 12px;text-align:left;font-size:13px;color:#6b7280;">Checkpoint</th>
            <th style="padding:8px 12px;text-align:left;font-size:13px;color:#6b7280;">Rules</th>
          </tr>
        </thead>
        <tbody>
          ${checkpointRows}
        </tbody>
      </table>
    </div>`;

  // --- Full page ---
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>AX Accessibility Report — ${esc(projectName)}</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      background: #f9fafb;
      color: #111827;
      margin: 0;
      padding: 0;
      line-height: 1.5;
    }
    .container { max-width: 960px; margin: 0 auto; padding: 16px 24px 48px; }
    details > summary::-webkit-details-marker { display: none; }
    details > summary::before { content: '\\25B6'; margin-right: 8px; font-size: 10px; transition: transform 0.2s; display: inline-block; }
    details[open] > summary::before { transform: rotate(90deg); }
    @media print {
      details { break-inside: avoid; }
      details[open] > summary ~ * { display: block !important; }
    }
    @media (max-width: 640px) {
      .container { padding: 12px 16px 32px; }
    }
  </style>
</head>
<body>
  <div class="container">
    ${headerHtml}
    ${categoryHtml}
    ${checkpointHtml}
    ${topIssuesHtml}
    ${filesHtml}
    <footer style="text-align:center;color:#9ca3af;font-size:12px;padding:16px 0;border-top:1px solid #e5e7eb;">
      Generated by <strong>ax</strong> v2.0.0 &mdash; ${esc(date)}
    </footer>
  </div>
</body>
</html>`;
}
