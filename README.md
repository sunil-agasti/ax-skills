<div align="center">

# ax-mcp

**Full-Stack Accessibility Auditing & Auto-Fix Agent**

[![Node.js](https://img.shields.io/badge/Node.js-18+-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5+-3178C6?logo=typescript&logoColor=white)](https://typescriptlang.org)
[![MCP](https://img.shields.io/badge/MCP-1.29-8B5CF6)](https://modelcontextprotocol.io)
[![Rules](https://img.shields.io/badge/Rules-59-22c55e)]()
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

Scan any project for accessibility violations. Get scores. Auto-fix issues.

Works as a **Claude Code MCP server** or a **standalone CLI**.

[Quick Start](#quick-start) &#8226; [59 Rules](#59-rules) &#8226; [HTML Report](#html-report) &#8226; [Architecture](#architecture) &#8226; [CLI Usage](#cli-usage) &#8226; [MCP Integration](#mcp-integration)

</div>

---

## What is ax-mcp?

**ax-mcp** is an accessibility auditing agent that checks your code against three industry standards:

| Standard | Coverage |
|----------|----------|
| **Apple AA+ Standard v4.1.1** | Typography, information architecture, color, visual indicators, animation, interaction |
| **WCAG 2.1 / 2.2 (AA level)** | Perceivable, operable, understandable, robust |
| **Apple Human Interface Guidelines** | Dynamic Type, VoiceOver, touch targets, reduce motion |

It analyzes **HTML**, **JSX/TSX**, and **CSS/SCSS** files to find violations, calculates an accessibility score (0-100) per file and per category, generates a **visual HTML report** that auto-opens in your browser, and can **auto-fix 18 rule types** with a single command.

---

## Quick Start

### As a CLI

```bash
# Install from local clone
git clone https://github.pie.apple.com/s-agasti/ax-mcp.git
cd ax-mcp && npm install && npm run build && npm install -g .

# Audit any project (generates HTML report + opens in browser)
ax-mcp audit /path/to/your/project --format html

# See all 59 rules
ax-mcp rules

# Preview auto-fixes (dry run)
ax-mcp fix /path/to/your/project

# Apply fixes
ax-mcp fix /path/to/your/project --apply
```

### As a Claude Code MCP Server (Recommended)

**Step 1:** Clone, build & install

```bash
git clone https://github.pie.apple.com/s-agasti/ax-mcp.git
cd ax-mcp
npm install
npm run build
npm install -g .
```

**Step 2:** Run setup (auto-configures Claude Code)

```bash
ax-mcp setup
```

This automatically adds ax-mcp to both `~/.claude.json` and `~/.claude/settings.local.json` with all tool permissions. Existing settings are preserved.

**Step 3:** Restart Claude Code

**Step 4:** Open any project and type:

```
audit this project for accessibility
```

The audit runs automatically, generates `ax-report.html` with full visual results, and opens it in your browser. Claude then asks if you want to fix the issues.

**Other commands you can use:**
- *"Fix the accessibility issues"* — auto-fixes what it can
- *"Audit just this file: src/App.tsx"* — single file audit
- *"What AX rules do you check?"* — lists all 59 rules

---

## HTML Report

Every audit automatically generates `ax-report.html` in the project directory and opens it in your browser. The report includes:

- **Overall score** with pass/fail label (Passing >=80, Needs Work 50-79, Critical <50)
- **Scoring legend** — MUST=-10, SHOULD=-4, MAY=-1 deductions
- **Category score bars** for all 9 categories
- **AX Team Checkpoint Coverage** — pass/fail for all 19 QA checkpoints
- **Top Issues table** with severity badges, rule IDs, descriptions, affected files, and counts
- **File-by-File Report** — collapsible sections per file with every violation: line number, message, code snippet, fix suggestion, and auto-fix badge

---

## How It Works

### Scanning (audit)

```
1. DISCOVER FILES
   fast-glob finds all .html/.htm/.jsx/.tsx/.css/.scss/.less files
   Auto-skips: node_modules/, dist/, build/, target/, out/, .next/, .nuxt/, 
               .svelte-kit/, .git/, coverage/, vendor/, __generated__/, .cache/
               *.test.*, *.spec.*, __tests__/, __mocks__/, test/, e2e/, cypress/

2. PARALLEL SCAN (batch of 100 files)
   All files in each batch analyzed simultaneously via Promise.all
   Within each file, all 3 analyzers run in parallel:

   HTML/JSX Analyzer (Babel AST + regex)
   ├── Parses JSX/TSX into AST, walks each node
   ├── Regex patterns for plain HTML files
   └── Checks: alt text, headings, keyboard handlers, links, forms,
       page titles, target="_blank", landmarks, lang attribute, duplicate IDs

   CSS Analyzer (PostCSS AST)
   ├── Parses CSS/SCSS into AST, walks declarations
   ├── Resolves var() from :root and @media (prefers-color-scheme: dark)
   └── Checks: color contrast (text + non-text), font size, font weight,
       focus outlines, touch targets, text styling, :focus-visible, 
       prefers-reduced-motion, SVG fill/stroke contrast

   Component Analyzer (Babel AST, JSX/TSX only)
   └── Checks: duplicate aria-labels, dialog labels, tabindex misuse,
       interactive state (aria-selected/aria-checked), fake interactivity
       (role="link" without handler), decorative images, ALL CAPS labels,
       aria-hidden on interactive elements, fake headings

3. SCORE
   Each violation costs points: MUST = -10, SHOULD = -4, MAY = -1
   Scores calculated per-file, per-category, and overall (0-100)

4. REPORT
   HTML report generated in project directory → auto-opens in browser
   Includes: scores, category bars, checkpoint coverage, file-by-file violations
```

### Auto-Fixing (18 rule types)

```
1. Same parallel scan as above → finds all violations
2. Filter to only auto-fixable violations (18 rule types)
3. For each fixable violation:
   ├── Look up the fixer function for that rule ID
   ├── Fixer reads the original line of code
   └── Generates a replacement line (e.g., adds alt="", removes outline:none)
4. Sort edits bottom-up per file (so line numbers don't shift)
5. Write all modified files to disk in one batch
```

**Auto-fixable:** Alt text placeholders, keyboard handlers, focus outlines, heading levels, font sizes, text styling, aria-required, target="_blank" warnings, removing fake interactivity, hiding decorative images, lang attribute

### Manual Fixes (remaining violations)

These can't be auto-fixed because they require human decisions:

| Category | Why manual? |
|----------|------------|
| Touch target sizing | Needs design/layout changes |
| Color contrast | Needs color palette decisions |
| Landmark regions | Needs app structure decisions |
| Focus management in modals | Needs behavior logic |
| DOM order | Needs layout restructuring |
| Interactive element state | Needs aria-selected/aria-current logic |
| Content below headings | Needs content restructuring |

---

## 59 Rules

### Color & Contrast — 4 rules

| ID | Severity | Rule | Auto-Fix |
|----|----------|------|:--------:|
| CC-001 | MUST | Normal text contrast >= 4.5:1 | |
| CC-002 | MUST | Large text contrast >= 3:1 | |
| CC-003 | MUST | Non-text UI element contrast >= 3:1 | |
| CC-004 | MUST | No color-alone information conveyance | Yes |

### Typography — 11 rules

| ID | Severity | Rule | Auto-Fix |
|----|----------|------|:--------:|
| TYP-001 | MUST | No underlined non-interactive text | Yes |
| TYP-002 | MUST | Web font-size minimum 10px | Yes |
| TYP-003 | SHOULD | Form inputs minimum 16px font-size | Yes |
| TYP-004 | SHOULD | Avoid font-weight below 200 | Yes |
| TYP-005 | SHOULD | No fully justified text | Yes |
| TYP-006 | MUST | No italicized large text blocks | Yes |
| TYP-007 | MUST | No all-caps large text blocks | Yes |
| TYP-008 | MUST | Line length max ~80 characters | |
| TYP-009 | MUST | Support bold text accessibility (iOS) | |
| TYP-010 | SHOULD | Use system text styles when possible | |
| TYP-011 | MUST | macOS body text minimum 13pt | Yes |

### Keyboard & Focus — 10 rules

| ID | Severity | Rule | Auto-Fix |
|----|----------|------|:--------:|
| KF-001 | MUST | Interactive controls keyboard reachable | Yes |
| KF-002 | MUST | Visible focus indicator (3:1 contrast) | Yes |
| KF-003 | SHOULD | DOM order matches visual order | |
| KF-004 | MUST | Focus not lost during navigation | |
| KF-005 | MUST | Focus directed to new content | |
| KF-006 | MUST | Skip-to-content link present | Yes |
| KF-007 | MUST | Links with target="_blank" must warn users | Yes |
| KF-008 | MUST | Non-interactive elements must not receive focus | Yes |
| KF-010 | SHOULD | Use :focus-visible instead of :focus | |
| KF-011 | MUST | Hidden elements must not be keyboard focusable | Yes |

### Information Architecture — 14 rules

| ID | Severity | Rule | Auto-Fix |
|----|----------|------|:--------:|
| IA-001 | MUST | Logical content order | |
| IA-002 | SHOULD | CSS-disabled readability | |
| IA-003 | MUST | View hierarchy ordering (iOS/macOS) | |
| IA-004 | MUST | Information chunking | |
| IA-005 | MUST | Related content discoverable | |
| IA-006 | MUST | No single-orientation restriction | Yes |
| IA-007 | SHOULD | Info visible, not tooltip-only | |
| IA-008 | MUST | PDF tags logically nested | |
| IA-009 | SHOULD | Page title must be unique and descriptive | |
| IA-010 | SHOULD | Interactive element state programmatically conveyed | |
| IA-011 | MUST | Non-interactive elements must not expose interactive semantics | Yes |
| IA-012 | MUST | Page must have landmark regions (main, nav) | |
| IA-013 | MUST | Page language (lang attribute) must be defined | Yes |
| IA-014 | MUST | Elements must not have duplicate IDs | |

### Headings — 4 rules

| ID | Severity | Rule | Auto-Fix |
|----|----------|------|:--------:|
| HD-001 | MUST | Sequential heading order | Yes |
| HD-002 | SHOULD | Content below headings | |
| HD-003 | SHOULD | Modal headings start at h2 | Yes |
| HD-004 | SHOULD | Section titles must use semantic heading elements | |

### Forms & Modals — 4 rules

| ID | Severity | Rule | Auto-Fix |
|----|----------|------|:--------:|
| FM-001 | MUST | Required fields identifiable (aria-required) | Yes |
| FM-002 | MUST | Focus moves into modal on open | |
| FM-003 | MUST | Focus returns to trigger on close | |
| FM-004 | MUST | No focus trapping (browser toolbar accessible) | |

### Images & ARIA — 6 rules

| ID | Severity | Rule | Auto-Fix |
|----|----------|------|:--------:|
| IM-001 | MUST | Functional images need programmatic labels | Yes |
| IM-002 | MUST | Unique label values for repeated visuals | |
| IM-003 | MUST | Alt text for informative images | Yes |
| IM-004 | MUST | Decorative images must be hidden from AT | Yes |
| IM-005 | SHOULD | Alt text and aria-label must not be in ALL CAPS | Yes |
| IM-006 | MUST | Interactive elements must not be hidden with aria-hidden | Yes |

### Touch Targets — 2 rules

| ID | Severity | Rule | Auto-Fix |
|----|----------|------|:--------:|
| TT-001 | MUST | Minimum 24x24px touch target | |
| TT-002 | SHOULD | Recommended 44x44px touch target | |

### Responsiveness — 4 rules

| ID | Severity | Rule | Auto-Fix |
|----|----------|------|:--------:|
| RS-001 | MUST | No layout break at 200% text zoom | |
| RS-002 | MUST | No 2D scrolling on overflow | |
| RS-003 | MUST | Content responsive at 400% zoom | |
| RS-004 | MUST | Animations must respect prefers-reduced-motion | |

---

## AX Team QA Checkpoint Mapping

Each checkpoint from the AX team's 19-point QA checklist is covered by one or more rules. The HTML report shows pass/fail status per checkpoint.

| ID | Checkpoint | Rules |
|----|-----------|-------|
| QA-1 | Focus outline visibility & contrast | KF-002 |
| QA-2 | Text color contrast (4.5:1 / 3:1) | CC-001, CC-002 |
| QA-3 | Non-text UI element contrast (3:1) | CC-003 |
| QA-4 | No color-alone info conveyance | CC-004 |
| QA-5 | Responsiveness at 200% zoom | RS-001, RS-002 |
| QA-6 | Keyboard navigation & focus order | KF-001, KF-002, KF-003, KF-004 |
| QA-7 | Focus directed to new content | KF-005 |
| QA-8 | Page titles unique & descriptive | IA-009 |
| QA-9 | Touch targets sufficient size | TT-001, TT-002 |
| T-1 | Programmatic labels & unique labels | IM-001, IM-002, IM-003 |
| T-2 | Font-size minimum 10px | TYP-002 |
| T-3 | No all-caps large text blocks | TYP-007 |
| T-4 | Responsive at 400% zoom | RS-003 |
| T-5 | Interactive element state visible | IA-010 |
| T-6 | Heading order sequential | HD-001, HD-002 |
| T-7 | Modal headings start at h2 | HD-003 |
| T-8 | Modal focus management | FM-002, FM-003, FM-004 |
| T-9 | New window warning for users | KF-007 |
| T-10 | Required fields identifiable | FM-001 |

---

## Scoring System

Scores are calculated per-file, per-category, and overall using weighted deductions:

| Severity | Points Deducted | Meaning |
|----------|----------------|---------|
| **MUST** | -10 per violation | Hard requirement. Failure = accessibility barrier |
| **SHOULD** | -4 per violation | Strong recommendation |
| **MAY** | -1 per violation | Optional improvement |

- **File Score** = max(0, 100 - sum of deductions)
- **Category Score** = proportional average across affected vs clean files
- **Overall Score** = average of all file scores
- **Score >= 80**: Passing (CLI exit code 0)
- **Score < 80**: Failing (CLI exit code 1, suitable for CI/CD gates)

---

## Architecture

```
Your Project          Analyzers              Scoring              Report
HTML/JSX/CSS   -->   HTML/JSX (Babel)   -->   MUST=-10    -->   HTML (auto-opens)
                     CSS (PostCSS)            SHOULD=-4         JSON
                     Component (AST)          MAY=-1            Text
                                                  |
                                          Fixers (18 rules)
                                          Preview + Apply
```

### Project Structure

```
ax-mcp/
├── src/
│   ├── cli.ts                   CLI (audit, fix, rules, setup, serve)
│   ├── index.ts                 MCP server entry (stdio transport)
│   ├── server.ts                Tool/resource/prompt registration
│   ├── rules/categories/        59 rules in 9 category files
│   ├── analyzers/
│   │   ├── html-jsx-analyzer.ts Babel AST + regex (HTML/JSX/TSX)
│   │   ├── css-analyzer.ts      PostCSS AST (CSS/SCSS)
│   │   └── component-analyzer.ts Cross-cutting JSX checks
│   ├── fixers/registry.ts       18 auto-fix functions
│   ├── scoring/index.ts         Weighted scoring algorithm
│   └── report/html-reporter.ts  Visual HTML report generator
├── dist/                        Compiled JavaScript
├── test-fixtures/               Sample files with known violations
└── package.json
```

### File Discovery

Scans: `**/*.{html,htm,jsx,tsx,css,scss,less}`

Auto-excludes: `node_modules/`, `dist/`, `build/`, `target/`, `out/`, `output/`, `.next/`, `.nuxt/`, `.svelte-kit/`, `.git/`, `coverage/`, `*.min.css`, `*.min.js`, `vendor/`, `third-party/`, `public/static/`, `__generated__/`, `.cache/`, `storybook-static/`, `*.test.*`, `*.spec.*`, `__tests__/`, `__mocks__/`, `__snapshots__/`, `test/`, `tests/`, `e2e/`, `cypress/`, `playwright/`

---

## CLI Usage

```bash
# Full project audit (text output)
ax-mcp audit .

# HTML report (auto-opens in browser)
ax-mcp audit . --format html

# Filter by severity or category
ax-mcp audit . --severity MUST --category typography

# JSON output
ax-mcp audit . --format json

# Single file audit
ax-mcp audit-file ./src/components/Header.tsx

# Preview auto-fixes (dry run)
ax-mcp fix .

# Apply fixes
ax-mcp fix . --apply

# Fix specific rules only
ax-mcp fix . --apply --rules CC-004,KF-002

# List all rules
ax-mcp rules
ax-mcp rules --category keyboard-focus
ax-mcp rules --severity MUST

# Setup Claude Code integration
ax-mcp setup

# Update to latest version (pulls, rebuilds, reinstalls)
ax-mcp update

# Start MCP server (used by Claude Code internally)
ax-mcp serve
```

### Exit Codes

| Code | Meaning |
|------|---------|
| `0` | Score >= 80 (passing) |
| `1` | Score < 80 (failing) |

---

## MCP Integration

### 5 MCP Tools

| Tool | Description |
|------|-------------|
| `ax_audit` | Full project audit — generates HTML report, opens in browser, returns scores and top violations |
| `ax_audit_file` | Single file audit with per-category breakdown |
| `ax_fix` | Auto-fix violations (dry-run by default, set dryRun=false to apply) |
| `ax_rules` | List and filter all 59 rules |
| `ax_sync_rules` | Fetch latest rules from aa.apple.com |

### MCP Resources

| URI | Description |
|-----|-------------|
| `ax://rules/all` | Complete 59-rule database |
| `ax://rules/category/{name}` | Rules filtered by category |

---

## Auto-Fix Examples

```diff
# IM-001: Add alt text to images
- <img src="/logo.png" />
+ <img alt="[TODO: describe image]" src="/logo.png" />

# KF-001: Add keyboard handler
- <div onClick={() => alert('clicked')}>Click me</div>
+ <div tabIndex={0} onKeyDown={(e) => { ... }} onClick={() => alert('clicked')}>Click me</div>

# KF-007: Add new tab warning
- <a href="https://example.com" target="_blank">Link</a>
+ <a href="https://example.com" aria-label="[TODO: link text] (opens in new tab)" target="_blank">Link</a>

# HD-001: Fix heading level skip
- <h3>Skipped h2</h3>
+ <h2>Skipped h2</h2>

# KF-002: Restore focus indicator
- button:focus { outline: none; }
+ button:focus { outline: 2px solid currentColor; outline-offset: 2px; }

# TYP-002: Fix minimum font size
- font-size: 8px;
+ font-size: 10px;
```

---

## Standards Reference

| Standard | URL |
|----------|-----|
| Apple AA+ Standard | https://aa.apple.com/version/4.1.1/ |
| WCAG 2.1 | https://www.w3.org/TR/WCAG21/ |
| WCAG 2.2 | https://www.w3.org/TR/WCAG22/ |
| Apple HIG Accessibility | https://developer.apple.com/design/human-interface-guidelines/accessibility |

---

## Roadmap

- [x] 59 rules across 9 categories
- [x] 18 auto-fixable rules
- [x] CLI + MCP server
- [x] HTML report with auto-open in browser
- [x] AX team checkpoint coverage section
- [x] `ax-mcp setup` for zero-config Claude Code integration
- [x] `ax-mcp serve` for MCP server mode
- [x] Parallel file scanning (batch 100, parallel analyzers)
- [x] Build/target directory exclusions
- [x] CSS variable resolution for dark mode contrast
- [x] SVG icon/border contrast detection (CC-003)
- [ ] Vue & Angular template support
- [ ] SwiftUI accessibility checks
- [ ] CI/CD GitHub Action integration

---

## Tech Stack

| Component | Technology |
|-----------|-----------|
| Runtime | Node.js 18+ |
| Language | TypeScript 5+ |
| MCP SDK | @modelcontextprotocol/sdk 1.29 |
| JSX Parser | @babel/parser |
| CSS Parser | PostCSS |
| File Discovery | fast-glob |
| CLI Framework | Commander |
| Color Math | Built-in WCAG luminance calculator |
| AST Walking | Custom walker (zero dependencies) |

---

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/new-rule`)
3. Add your rule to the appropriate category file in `src/rules/categories/`
4. Add detection logic to the relevant analyzer
5. Optionally add an auto-fixer in `src/fixers/registry.ts`
6. Run `npm run build` and test with `ax-mcp audit-file your-test.tsx`
7. Submit a pull request

---

## License

MIT

---

<div align="center">

Built with the [Model Context Protocol](https://modelcontextprotocol.io) for [Claude Code](https://claude.ai/code)

</div>
