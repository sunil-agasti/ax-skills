<div align="center">

# ax-mcp

**Full-Stack Accessibility Auditing & Auto-Fix Agent**

[![Node.js](https://img.shields.io/badge/Node.js-22+-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)](https://typescriptlang.org)
[![MCP](https://img.shields.io/badge/MCP-1.29-8B5CF6?logo=data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyNCIgaGVpZ2h0PSIyNCIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJub25lIiBzdHJva2U9IndoaXRlIiBzdHJva2Utd2lkdGg9IjIiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCI+PHBhdGggZD0iTTEyIDJMNiAxMmw2IDEwIDYtMTBMMTIgMnoiLz48L3N2Zz4=)](https://modelcontextprotocol.io)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

Scan any project for accessibility violations. Get scores. Auto-fix issues.

Works as a **Claude Code MCP server** or a **standalone CLI**.

[Quick Start](#quick-start) &#8226; [Rules](#44-rules) &#8226; [Architecture](#architecture) &#8226; [CLI Usage](#cli-usage) &#8226; [MCP Integration](#mcp-integration)

</div>

---

## What is ax-mcp?

**ax-mcp** is an accessibility auditing agent that checks your code against three industry standards:

| Standard | Coverage |
|----------|----------|
| **Apple AA+ Standard v4.1.1** | Typography, information architecture, color, interaction |
| **WCAG 2.1 / 2.2 (AA level)** | Perceivable, operable, understandable, robust |
| **Apple Human Interface Guidelines** | Dynamic Type, VoiceOver, touch targets |

It analyzes **JSX/TSX** and **CSS/SCSS** files to find violations, calculates an accessibility score (0-100) per file and per category, and can **auto-fix 18 rule types** with a single command.

---

## Quick Start

### As a CLI

```bash
# Install globally from npm
npm install -g ax-mcp

# Audit any project
ax-mcp audit /path/to/your/project

# See all rules
ax-mcp rules

# Preview auto-fixes (dry run)
ax-mcp fix /path/to/your/project

# Apply fixes
ax-mcp fix /path/to/your/project --apply
```

<details>
<summary>Developing locally (clone & build)</summary>

```bash
git clone https://github.com/sunilkumaragasti/ax-mcp.git
cd ax-mcp
npm install
npm run build
node dist/cli.js audit /path/to/your/project
```
</details>

### As a Claude Code MCP Server

**Step 1:** Clone & build (one-time)

```bash
git clone https://github.com/sunilkumaragasti/ax-mcp.git
cd ax-mcp
npm install
npm run build
```

**Step 2:** Add to `~/.claude/settings.local.json`

If you already have this file, merge these entries into your existing config — don't replace the whole file.

**Option A: After `npm install -g ax-mcp`** (once published to npm)

```json
{
  "permissions": {
    "allow": [
      "mcp__ax-mcp__ax_audit",
      "mcp__ax-mcp__ax_audit_file",
      "mcp__ax-mcp__ax_fix",
      "mcp__ax-mcp__ax_rules",
      "mcp__ax-mcp__ax_sync_rules"
    ]
  },
  "mcpServers": {
    "ax-mcp": {
      "command": "ax-mcp",
      "args": ["serve"]
    }
  }
}
```

**Option B: Using local clone** (before npm publish)

```json
{
  "permissions": {
    "allow": [
      "mcp__ax-mcp__ax_audit",
      "mcp__ax-mcp__ax_audit_file",
      "mcp__ax-mcp__ax_fix",
      "mcp__ax-mcp__ax_rules",
      "mcp__ax-mcp__ax_sync_rules"
    ]
  },
  "mcpServers": {
    "ax-mcp": {
      "command": "node",
      "args": ["/absolute/path/to/ax-mcp/dist/cli.js", "serve"]
    }
  }
}
```

> Replace `/absolute/path/to/ax-mcp` with the actual path where you cloned the repo.

**Step 3:** Restart Claude Code

**Step 4:** Open any project and type:

```
audit this project for accessibility
```

The audit runs automatically, generates an `ax-report.html` with full visual results, and opens it in your browser.

**Other commands you can use:**
- *"Fix the accessibility issues"* — auto-fixes what it can
- *"Audit just this file: src/App.tsx"* — single file audit
- *"What AX rules do you check?"* — lists all 47 rules

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                          ax-mcp                                     │
│                                                                     │
│  ┌──────────────┐    ┌──────────────┐    ┌────────────────────┐    │
│  │  MCP Server   │    │  CLI Binary   │    │  MCP Resources     │    │
│  │  (stdio)      │    │  (commander)  │    │  ax://rules/*      │    │
│  │               │    │               │    │                    │    │
│  │  5 Tools:     │    │  Commands:    │    │  Pre-hook context  │    │
│  │  ax_audit     │    │  audit        │    │  for Claude        │    │
│  │  ax_audit_file│    │  audit-file   │    └────────────────────┘    │
│  │  ax_fix       │    │  fix          │                              │
│  │  ax_rules     │    │  rules        │                              │
│  │  ax_sync_rules│    │  sync-rules   │                              │
│  └──────┬───────┘    └──────┬───────┘                              │
│         │                   │                                       │
│         └─────────┬─────────┘                                       │
│                   │                                                  │
│                   ▼                                                  │
│  ┌─────────────────────────────────────────────────────────────┐    │
│  │                    Rules Engine (44 rules)                   │    │
│  │                                                              │    │
│  │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────────┐   │    │
│  │  │Color     │ │Typography│ │Keyboard  │ │Images &      │   │    │
│  │  │Contrast  │ │(11 rules)│ │& Focus   │ │ARIA          │   │    │
│  │  │(4 rules) │ │          │ │(6 rules) │ │(3 rules)     │   │    │
│  │  └──────────┘ └──────────┘ └──────────┘ └──────────────┘   │    │
│  │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────────┐   │    │
│  │  │Info Arch │ │Touch     │ │Headings  │ │Responsive-   │   │    │
│  │  │(8 rules) │ │Targets   │ │(3 rules) │ │ness          │   │    │
│  │  │          │ │(2 rules) │ │          │ │(3 rules)     │   │    │
│  │  └──────────┘ └──────────┘ └──────────┘ └──────────────┘   │    │
│  │  ┌──────────┐                                                │    │
│  │  │Forms &   │                                                │    │
│  │  │Modals    │                                                │    │
│  │  │(4 rules) │                                                │    │
│  │  └──────────┘                                                │    │
│  └──────────────────────────┬──────────────────────────────────┘    │
│                              │                                       │
│                              ▼                                       │
│  ┌─────────────────────────────────────────────────────────────┐    │
│  │                      Analyzers                               │    │
│  │                                                              │    │
│  │  ┌─────────────────┐  ┌──────────────┐  ┌───────────────┐  │    │
│  │  │  HTML/JSX        │  │  CSS          │  │  Component    │  │    │
│  │  │  Analyzer        │  │  Analyzer     │  │  Analyzer     │  │    │
│  │  │                  │  │               │  │               │  │    │
│  │  │  Babel Parser    │  │  PostCSS      │  │  Babel Parser │  │    │
│  │  │  + AST Walker    │  │  AST Walker   │  │  + AST Walker │  │    │
│  │  │                  │  │               │  │               │  │    │
│  │  │  Checks:         │  │  Checks:      │  │  Checks:      │  │    │
│  │  │  - alt text      │  │  - contrast   │  │  - aria-labels│  │    │
│  │  │  - headings      │  │  - font-size  │  │  - dialogs    │  │    │
│  │  │  - keyboard      │  │  - font-weight│  │  - tab index  │  │    │
│  │  │  - skip links    │  │  - focus      │  │  - inline     │  │    │
│  │  │  - forms         │  │  - touch size │  │    styles     │  │    │
│  │  │  - orientation   │  │  - text-align │  │  - duplicates │  │    │
│  │  └─────────────────┘  └──────────────┘  └───────────────┘  │    │
│  └──────────────────────────┬──────────────────────────────────┘    │
│                              │                                       │
│                    ┌─────────┴─────────┐                            │
│                    ▼                   ▼                             │
│  ┌──────────────────────┐  ┌──────────────────────┐                │
│  │   Scoring Engine      │  │   Fixer Engine        │                │
│  │                       │  │                       │                │
│  │  MUST  = -10 pts      │  │  18 auto-fix rules    │                │
│  │  SHOULD= -4 pts       │  │  Dry-run by default   │                │
│  │  MAY   = -1 pt        │  │  Bottom-up patching   │                │
│  │                       │  │  Diff preview          │                │
│  │  Per-file scores      │  │                       │                │
│  │  Per-category scores  │  │  Generates:           │                │
│  │  Overall project score│  │  - EditOperations     │                │
│  └──────────────────────┘  │  - FilePatch diffs     │                │
│                             └──────────────────────┘                │
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐    │
│  │                   Utilities                                  │    │
│  │                                                              │    │
│  │  ┌────────────┐  ┌─────────────┐  ┌──────────────────────┐ │    │
│  │  │ Color      │  │ File        │  │ AST Helpers          │ │    │
│  │  │ Contrast   │  │ Discovery   │  │ (custom walker,      │ │    │
│  │  │ Calculator │  │ (fast-glob) │  │  no @babel/traverse) │ │    │
│  │  │ (WCAG)     │  │             │  │                      │ │    │
│  │  └────────────┘  └─────────────┘  └──────────────────────┘ │    │
│  └─────────────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────────┘
```

### Data Flow

```
  Project Folder
       │
       ▼
  ┌──────────┐     ┌────────────┐     ┌──────────┐     ┌────────────┐
  │ Discover  │────▶│  Analyze   │────▶│  Score   │────▶│   Report   │
  │ Files     │     │  (3 pass)  │     │ (weight) │     │  (or Fix)  │
  └──────────┘     └────────────┘     └──────────┘     └────────────┘
   fast-glob        Babel AST          MUST=10          JSON + text
   .tsx .css         PostCSS           SHOULD=4          summary
   .jsx .scss        Regex             MAY=1             diff preview
```

---

## 44 Rules

### Color & Contrast

| ID | Severity | Rule | Auto-Fix |
|----|----------|------|:--------:|
| CC-001 | MUST | Normal text contrast >= 4.5:1 | |
| CC-002 | MUST | Large text contrast >= 3:1 | |
| CC-003 | MUST | Non-text UI element contrast >= 3:1 | |
| CC-004 | MUST | No color-alone information conveyance | Yes |

### Typography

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

### Information Architecture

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

### Keyboard & Focus

| ID | Severity | Rule | Auto-Fix |
|----|----------|------|:--------:|
| KF-001 | MUST | Interactive controls keyboard reachable | Yes |
| KF-002 | MUST | Visible focus indicator (3:1 contrast) | Yes |
| KF-003 | SHOULD | DOM order matches visual order | |
| KF-004 | MUST | Focus not lost during navigation | |
| KF-005 | MUST | Focus directed to new content | |
| KF-006 | MUST | Skip-to-content link present | Yes |

### Touch Targets

| ID | Severity | Rule | Auto-Fix |
|----|----------|------|:--------:|
| TT-001 | MUST | Minimum 24x24px touch target | |
| TT-002 | SHOULD | Recommended 44x44px touch target | |

### Headings

| ID | Severity | Rule | Auto-Fix |
|----|----------|------|:--------:|
| HD-001 | MUST | Sequential heading order | Yes |
| HD-002 | SHOULD | Content below headings | |
| HD-003 | SHOULD | Modal headings start at h2 | Yes |

### Forms & Modals

| ID | Severity | Rule | Auto-Fix |
|----|----------|------|:--------:|
| FM-001 | MUST | Required fields identifiable | Yes |
| FM-002 | MUST | Focus moves into modal on open | |
| FM-003 | MUST | Focus returns to trigger on close | |
| FM-004 | MUST | No focus trapping (browser toolbar accessible) | |

### Images & ARIA

| ID | Severity | Rule | Auto-Fix |
|----|----------|------|:--------:|
| IM-001 | MUST | Functional images need programmatic labels | Yes |
| IM-002 | MUST | Unique label values for repeated visuals | |
| IM-003 | MUST | Alt text for informative images | Yes |

### Responsiveness

| ID | Severity | Rule | Auto-Fix |
|----|----------|------|:--------:|
| RS-001 | MUST | No layout break at 200% text zoom | |
| RS-002 | MUST | No 2D scrolling on overflow | |
| RS-003 | MUST | Content responsive at 400% zoom | |

---

## Scoring System

Scores are calculated per-file, per-category, and overall using weighted deductions:

| Severity | Points Deducted | Meaning |
|----------|----------------|---------|
| **MUST** | -10 per violation | Hard requirement. Failure = accessibility barrier |
| **SHOULD** | -4 per violation | Strong recommendation |
| **MAY** | -1 per violation | Optional improvement |

```
File Score     = max(0, 100 - sum(deductions))
Category Score = max(0, 100 - sum(deductions_in_category))
Overall Score  = average(all_file_scores)
```

### Example Output

```
AX Audit Report
===============
Overall Score: 73/100
Files Analyzed: 24
Total Violations: 31

Category Breakdown:
  Color Contrast            85/100  (3 violations)
  Typography                92/100  (2 violations)
  Images Aria               45/100  (6 violations)
  Keyboard Focus            70/100  (3 violations)
  Touch Targets             95/100  (1 violation)

Top Issues (by severity):
  [MUST] IM-001: 4x — Images missing alt text
  [MUST] CC-001: 2x — Text below 4.5:1 contrast
  [MUST] KF-002: 1x — Focus indicator removed

Lowest-Scoring Files:
  src/components/Header.tsx    52/100  (5 violations)
  src/pages/Login.tsx          61/100  (4 violations)
```

---

## CLI Usage

```bash
# Full project audit
node dist/cli.js audit .
node dist/cli.js audit ./src --severity MUST --format json

# Single file audit
node dist/cli.js audit-file ./src/components/Header.tsx

# Preview auto-fixes (dry run — no changes written)
node dist/cli.js fix .

# Apply fixes
node dist/cli.js fix . --apply

# Fix specific rules only
node dist/cli.js fix . --apply --rules CC-004,KF-002

# List rules
node dist/cli.js rules
node dist/cli.js rules --category typography
node dist/cli.js rules --severity MUST

# Sync latest rules from aa.apple.com
node dist/cli.js sync-rules
node dist/cli.js sync-rules --token $APPLE_AUTH_TOKEN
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
| `ax_audit` | Full project audit with scores and violation details |
| `ax_audit_file` | Single file audit with per-category breakdown |
| `ax_fix` | Auto-fix violations (dry-run by default) |
| `ax_rules` | List and filter all 44 rules |
| `ax_sync_rules` | Fetch latest rules from aa.apple.com |

### MCP Resources (Pre-Hook)

The rules database is exposed as MCP resources so Claude can load them into context before auditing:

| URI | Description |
|-----|-------------|
| `ax://rules/all` | Complete 44-rule database |
| `ax://rules/category/{name}` | Rules filtered by category |

### MCP Prompt

| Prompt | Description |
|--------|-------------|
| `ax-audit-context` | Loads full rules + scoring + audit workflow into context |

---

## Project Structure

```
ax-mcp/
├── src/
│   ├── index.ts                 # MCP server entry point (stdio)
│   ├── server.ts                # Tool/resource/prompt registration
│   ├── cli.ts                   # CLI entry point (commander)
│   ├── tools/
│   │   ├── ax-audit.ts          # Full project audit
│   │   ├── ax-audit-file.ts     # Single file audit
│   │   ├── ax-fix.ts            # Auto-fix engine
│   │   ├── ax-rules.ts          # Rules listing
│   │   ├── ax-sync-rules.ts     # Live rule sync
│   │   └── helpers.ts           # Response helpers
│   ├── rules/
│   │   ├── types.ts             # Rule, Violation, Severity types
│   │   ├── index.ts             # Rules registry
│   │   └── categories/          # 9 rule category files (44 rules)
│   ├── analyzers/
│   │   ├── html-jsx-analyzer.ts # JSX/TSX/HTML analysis
│   │   ├── css-analyzer.ts      # CSS/SCSS analysis
│   │   ├── component-analyzer.ts# Cross-cutting component checks
│   │   └── registry.ts          # File type → analyzer mapping
│   ├── fixers/
│   │   ├── registry.ts          # 18 auto-fix functions
│   │   └── types.ts             # EditOperation, FilePatch types
│   ├── scoring/
│   │   ├── index.ts             # Weighted scoring algorithm
│   │   └── types.ts             # Score types
│   └── utils/
│       ├── color.ts             # WCAG contrast calculator
│       ├── file-discovery.ts    # fast-glob file finder
│       ├── ast-helpers.ts       # Custom AST walker
│       └── logger.ts            # stderr logger
├── dist/                        # Compiled JavaScript
├── test-fixtures/               # Sample files with known violations
├── package.json
├── tsconfig.json
└── .mcp.json                    # MCP server registration
```

---

## Auto-Fix Examples

```diff
# IM-001: Add alt text to images
- <img src="/logo.png" />
+ <img alt="[TODO: describe image]" src="/logo.png" />

# KF-001: Add keyboard handler
- <div onClick={() => alert('clicked')}>Click me</div>
+ <div tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); } }} onClick={() => alert('clicked')}>Click me</div>

# HD-001: Fix heading level skip
- <h3>Skipped h2</h3>
+ <h2>Skipped h2</h2>

# KF-002: Restore focus indicator
- button:focus { outline: none; }
+ button:focus { outline: 2px solid currentColor; outline-offset: 2px; }

# TYP-005: Fix text justification
- text-align: justify;
+ text-align: left;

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
| Color Contrast (ColorLab) | https://ux.apple.com/resources/tools/ColorLab/ |

---

## Roadmap

- [x] **v1**: React/Next.js (JSX/TSX) + CSS/SCSS analysis
- [x] 44 rules across 9 categories
- [x] 18 auto-fixable rules
- [x] CLI + MCP server
- [x] WCAG contrast ratio calculator
- [x] Live rule sync from aa.apple.com
- [ ] **v2**: Vue, Angular, SwiftUI support
- [ ] Vite bundled build for zero-dep distribution
- [ ] Cross-file color analysis (CSS vars → HTML usage)
- [ ] CI/CD integration (GitHub Actions, pre-commit hooks)
- [ ] HTML report generation with visual score dashboard

---

## Tech Stack

| Component | Technology |
|-----------|-----------|
| Runtime | Node.js 22+ |
| Language | TypeScript 5.9 |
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
6. Run `npm run build` and test with `node dist/cli.js audit-file your-test.tsx`
7. Submit a pull request

---

## License

MIT

---

<div align="center">

Built with the [Model Context Protocol](https://modelcontextprotocol.io) for [Claude Code](https://claude.ai/code)

</div>
