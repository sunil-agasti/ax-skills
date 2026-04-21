<div align="center">

# ax

**Accessibility Auditing, Auto-Fix & Runtime Analysis**

[![Node.js](https://img.shields.io/badge/Node.js-18+-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5+-3178C6?logo=typescript&logoColor=white)](https://typescriptlang.org)
[![Rules](https://img.shields.io/badge/Rules-92-22c55e)]()
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

Scan any project for accessibility violations. Get scores. Auto-fix issues. Test real rendered contrast in light and dark mode.

Works as a **standalone CLI** or a **Claude Code agent**.

[Quick Start](#quick-start) · [How It Works](#how-it-works) · [92 Rules](#92-rules-across-13-categories) · [CLI Reference](#cli-reference) · [Claude Code Agent](#claude-code-agent)

</div>

---

## What does ax do?

**ax** checks your code against three accessibility standards and tells you exactly what's wrong, where, and how to fix it.

| Standard | What it checks |
|----------|---------------|
| **WCAG 2.1 / 2.2 (AA)** | Color contrast, keyboard access, forms, headings, ARIA, media captions, tables, landmarks |
| **Apple AA+ Standard v4.1.1** | Typography, information architecture, visual indicators, animation, interaction |
| **Apple HIG** | Dynamic Type, VoiceOver, touch targets, reduce motion |

### Two analysis modes working together

| Mode | What it sees | How |
|------|-------------|-----|
| **Static analysis** | Source code patterns, AST structure, declared CSS values | Babel parser, PostCSS, regex |
| **Runtime DOM analysis** | Real rendered colors, computed styles, focus indicators, dark mode contrast | Playwright (Chromium) |

Most tools do one or the other. **ax does both in a single command.**

### When to use each mode

| Command | Speed | What it catches | Best for |
|---------|-------|----------------|----------|
| `ax audit .` | ~2-3s per HTML file | Everything — static + real rendered contrast in light & dark mode | Full audits, PR reviews |
| `ax audit . --no-runtime` | Milliseconds | Source patterns, declared CSS — misses inherited backgrounds, CSS-in-JS, real dark mode contrast | Quick checks while coding |
| `ax audit . --url http://localhost:3000` | ~3-5s per URL | Full rendered page including JS-generated content, live contrast | Testing running apps |

**For color contrast specifically:**

| What | Static (`--no-runtime`) | Runtime (default) |
|------|------------------------|-------------------|
| Declared CSS colors (`color: #666`) | Checked | Checked |
| CSS variables (`var(--text)`) | Resolves from `:root` only | Real computed value |
| Inherited backgrounds (parent sets bg) | Missed | Caught |
| Dark mode (`prefers-color-scheme`) | Checks declared vars | Tests real rendering in both modes |
| CSS-in-JS / styled-components | Missed | Caught |

---

## Quick Start

### Install

```bash
git clone https://github.pie.apple.com/s-agasti/ax-skills.git
cd ax-skills
npm install
npm run build
npm install -g .
```

### Update to latest version

```bash
ax update
```

This single command pulls the latest changes from git, installs dependencies, rebuilds, and reinstalls globally. No need to remember multiple steps.

If you prefer to update manually:

```bash
cd ax-skills
git pull origin main
npm install
npm run build
npm install -g .
```

### Set up everything (Playwright + Claude Code agent)

```bash
ax setup
```

This single command installs:
- **Playwright** + Chromium browser (for runtime DOM analysis in light/dark mode)
- **ax-auditor** Claude Code agent (for conversational accessibility audits)
- Cleans any old MCP server config if you're migrating from v1.x

### Run your first audit

```bash
# Scan a project and open the visual report
ax audit /path/to/your/project --format html

# Quick text summary
ax audit .

# Scan a running app (requires Playwright)
ax audit . --url http://localhost:3000
```

### Check color contrast (light + dark mode)

```bash
# Full contrast check — renders pages in real browser, tests both light and dark mode
ax audit . --format html

# Check contrast on a running dev server
ax audit . --url http://localhost:3000 --format html

# Check only color contrast category
ax audit . --category color-contrast --format html

# Fast static-only contrast check (declared CSS values, no browser)
ax audit . --category color-contrast --no-runtime

# Check a single file
ax audit-file src/styles/tokens.css
```

The runtime analyzer launches Chromium, renders each page in both `prefers-color-scheme: light` and `prefers-color-scheme: dark`, extracts real computed colors via `getComputedStyle()`, and calculates WCAG contrast ratios. Violations show the exact foreground/background RGB values and which element failed.

### Fix issues automatically

```bash
# Preview what ax can fix (dry run)
ax fix .

# Apply the fixes
ax fix . --apply
```

### Set up Claude Code integration

```bash
ax setup
# Installs Playwright, Chromium, and the ax-auditor agent
# Then in Claude Code: @ax-auditor audit this project
```

---

## How It Works

### 1. Find files

ax scans your project for `.html`, `.htm`, `.jsx`, `.tsx`, `.css`, `.scss`, and `.less` files. It automatically skips `node_modules/`, `dist/`, `build/`, test files, and other non-source directories.

### 2. Analyze (static + runtime)

Every file goes through up to **4 analyzers** in parallel:

| Analyzer | What it checks | File types |
|----------|---------------|------------|
| **HTML/JSX** | Alt text, headings, keyboard handlers, ARIA roles, forms, links, landmarks, deprecated elements, lists, tables, media, iframes | .html .jsx .tsx |
| **CSS** | Color contrast (declared), font sizes, focus outlines, touch targets, text styling, reduced motion, CSS variables | .css .scss .less |
| **Component** | Duplicate aria-labels, dialog labels, tabindex misuse, fake interactivity, decorative images | .jsx .tsx |
| **Runtime DOM** | Real rendered contrast (light + dark mode), focus indicators, scrollable region focus, computed styles | .html |

The runtime analyzer launches a headless Chromium browser, renders each HTML file in both light and dark mode, and checks the actual computed styles — catching issues that static analysis misses (inherited backgrounds, CSS-in-JS, variable resolution).

### 3. Score

Each violation deducts points from a 100-point baseline:

| Severity | Deduction | Meaning |
|----------|-----------|---------|
| **MUST** | -10 points | Accessibility barrier. Must fix. |
| **SHOULD** | -4 points | Strong recommendation |
| **MAY** | -1 point | Nice to have |

Scores are calculated per-file, per-category, and overall. **Score >= 80 = passing.**

### 4. Report

ax generates an HTML report (`ax-report.html`) that auto-opens in your browser with:
- Overall score and pass/fail status
- Category score bars for all 13 categories
- AX Team 19-point QA checkpoint coverage
- Top issues sorted by severity
- File-by-file violations with line numbers, snippets, and fix suggestions

### 5. Fix

ax can auto-fix **18 rule types** — things like missing alt text, keyboard handlers, heading order, focus outlines, font sizes, and more. Preview first with `ax fix .`, then apply with `ax fix . --apply`.

---

## 92 Rules Across 13 Categories

### Color & Contrast — 4 rules

| ID | Sev | Rule | Fix |
|----|-----|------|:---:|
| CC-001 | MUST | Normal text contrast >= 4.5:1 | |
| CC-002 | MUST | Large text contrast >= 3:1 | |
| CC-003 | MUST | Non-text UI element contrast >= 3:1 | |
| CC-004 | MUST | No color-alone information conveyance | Y |

### Typography — 11 rules

| ID | Sev | Rule | Fix |
|----|-----|------|:---:|
| TYP-001 | MUST | No underlined non-interactive text | Y |
| TYP-002 | MUST | Web font-size minimum 10px | Y |
| TYP-003 | SHOULD | Form inputs minimum 16px font-size | Y |
| TYP-004 | SHOULD | Avoid font-weight below 200 | Y |
| TYP-005 | SHOULD | No fully justified text | Y |
| TYP-006 | MUST | No italicized large text blocks | Y |
| TYP-007 | MUST | No all-caps large text blocks | Y |
| TYP-008 | MUST | Line length max ~80 characters | |
| TYP-009 | MUST | Support bold text accessibility (iOS) | |
| TYP-010 | SHOULD | Use system text styles when possible | |
| TYP-011 | MUST | macOS body text minimum 13pt | Y |

### Keyboard & Focus — 10 rules

| ID | Sev | Rule | Fix |
|----|-----|------|:---:|
| KF-001 | MUST | Interactive controls keyboard reachable | Y |
| KF-002 | MUST | Visible focus indicator (3:1 contrast) | Y |
| KF-003 | SHOULD | DOM order matches visual order | |
| KF-004 | MUST | Focus not lost during navigation | |
| KF-005 | MUST | Focus directed to new content | |
| KF-006 | MUST | Skip-to-content link present | Y |
| KF-007 | MUST | Links with target="_blank" must warn users | Y |
| KF-008 | MUST | Non-interactive elements must not receive focus | Y |
| KF-010 | SHOULD | Use :focus-visible instead of :focus | |
| KF-011 | MUST | Hidden elements must not be keyboard focusable | Y |

### Information Architecture — 18 rules

| ID | Sev | Rule | Fix |
|----|-----|------|:---:|
| IA-001 | MUST | Logical content order | |
| IA-002 | SHOULD | CSS-disabled readability | |
| IA-003 | MUST | View hierarchy ordering (iOS/macOS) | |
| IA-004 | MUST | Information chunking | |
| IA-005 | MUST | Related content discoverable | |
| IA-006 | MUST | No single-orientation restriction | Y |
| IA-007 | SHOULD | Info visible, not tooltip-only | |
| IA-008 | MUST | PDF tags logically nested | |
| IA-009 | SHOULD | Page title must be unique and descriptive | |
| IA-010 | SHOULD | Interactive element state programmatically conveyed | |
| IA-011 | MUST | Non-interactive elements must not expose interactive semantics | Y |
| IA-012 | MUST | Page must have landmark regions (main, nav) | |
| IA-013 | MUST | Page language (lang attribute) must be defined | Y |
| IA-014 | MUST | Elements must not have duplicate IDs | |
| IA-015 | MUST | Document must have a valid title element | |
| IA-016 | SHOULD | Language value must be valid BCP 47 | |
| IA-017 | MUST | Viewport meta must not disable zoom | Y |
| IA-018 | MUST | Meta refresh must not be used | |

### Headings — 5 rules

| ID | Sev | Rule | Fix |
|----|-----|------|:---:|
| HD-001 | MUST | Sequential heading order | Y |
| HD-002 | SHOULD | Content below headings | |
| HD-003 | SHOULD | Modal headings start at h2 | Y |
| HD-004 | SHOULD | Section titles must use semantic heading elements | |
| HD-005 | SHOULD | Page should have an h1 heading | |

### Forms & Modals — 11 rules

| ID | Sev | Rule | Fix |
|----|-----|------|:---:|
| FM-001 | MUST | Required fields identifiable (aria-required) | Y |
| FM-002 | MUST | Focus moves into modal on open | |
| FM-003 | MUST | Focus returns to trigger on close | |
| FM-004 | MUST | No focus trapping (browser toolbar accessible) | |
| FM-005 | MUST | Form inputs must have associated labels | |
| FM-006 | SHOULD | Form fields must not have multiple labels | |
| FM-007 | MUST | Button elements must have accessible names | |
| FM-008 | MUST | Select elements must have accessible names | |
| FM-009 | MUST | Textarea elements must have accessible names | |
| FM-010 | SHOULD | Checkbox groups must have fieldset/legend | |
| FM-011 | SHOULD | Radio button groups must have fieldset/legend | |

### Images & ARIA — 10 rules

| ID | Sev | Rule | Fix |
|----|-----|------|:---:|
| IM-001 | MUST | Functional images need programmatic labels | Y |
| IM-002 | MUST | Unique label values for repeated visuals | |
| IM-003 | MUST | Alt text for informative images | Y |
| IM-004 | MUST | Decorative images must be hidden from AT | Y |
| IM-005 | SHOULD | Alt text and aria-label must not be in ALL CAPS | Y |
| IM-006 | MUST | Interactive elements must not be hidden with aria-hidden | Y |
| IM-007 | SHOULD | Image alt text must not repeat surrounding text | |
| IM-008 | MUST | Iframes must have titles | |
| IM-009 | MUST | Image map areas must have alt text | |
| IM-010 | MUST | Object elements must have alt text | |

### Touch Targets — 2 rules

| ID | Sev | Rule | Fix |
|----|-----|------|:---:|
| TT-001 | MUST | Minimum 24x24px touch target | |
| TT-002 | SHOULD | Recommended 44x44px touch target | |

### Responsiveness — 4 rules

| ID | Sev | Rule | Fix |
|----|-----|------|:---:|
| RS-001 | MUST | No layout break at 200% text zoom | |
| RS-002 | MUST | No 2D scrolling on overflow | |
| RS-003 | MUST | Content responsive at 400% zoom | |
| RS-004 | MUST | Animations must respect prefers-reduced-motion | |

### ARIA Validation — 6 rules

| ID | Sev | Rule | Fix |
|----|-----|------|:---:|
| AR-001 | MUST | ARIA roles must have required attributes | |
| AR-002 | SHOULD | No deprecated ARIA roles | |
| AR-003 | MUST | Dialog elements must have accessible names | |
| AR-004 | SHOULD | Proper use of aria-roledescription | |
| AR-005 | MUST | Document body must not be aria-hidden | Y |
| AR-006 | MUST | ARIA role values must be valid | |

### Lists & Tables — 7 rules

| ID | Sev | Rule | Fix |
|----|-----|------|:---:|
| LT-001 | MUST | Lists must use proper ul/ol/li elements | |
| LT-002 | MUST | List items must be inside a list container | |
| LT-003 | SHOULD | Definition lists must be properly structured | |
| LT-004 | MUST | Tables must use proper caption or aria-label | |
| LT-005 | MUST | Table cells must be associated with headers | |
| LT-006 | SHOULD | Table headers must have associated data cells | |
| LT-007 | SHOULD | Scope attribute on th must be valid | |

### Deprecated Elements — 2 rules

| ID | Sev | Rule | Fix |
|----|-----|------|:---:|
| DP-001 | MUST | marquee element must not be used | |
| DP-002 | MUST | blink element must not be used | Y |

### Media — 2 rules

| ID | Sev | Rule | Fix |
|----|-----|------|:---:|
| MD-001 | MUST | Video elements must have captions | |
| MD-002 | MUST | Audio elements must have captions or transcripts | |

---

## CLI Reference

### Audit a project

```bash
ax audit [path] [options]
```

| Flag | Description |
|------|-------------|
| `--format text\|json\|html` | Output format (default: text). HTML auto-opens in browser |
| `--severity MUST\|SHOULD\|MAY` | Show only violations at or above this severity |
| `--category <name>` | Filter by category (e.g. `typography`, `aria`, `lists-tables`) |
| `--max-files <n>` | Maximum files to scan (default: 500) |
| `--url <url>` | Also scan a live URL (e.g. `http://localhost:3000`) |
| `--no-runtime` | Skip Playwright browser analysis (faster, static-only) |
| `--color-scheme light\|dark` | Test only one color scheme (default: both) |

### Audit a single file

```bash
ax audit-file <file>
```

### Fix violations

```bash
ax fix [path] [options]
```

| Flag | Description |
|------|-------------|
| `--apply` | Apply fixes to files (default is dry-run preview) |
| `--rules <ids>` | Only fix specific rules (comma-separated, e.g. `KF-002,TYP-002`) |

### List rules

```bash
ax rules [options]
```

| Flag | Description |
|------|-------------|
| `--category <name>` | Filter by category |
| `--severity <level>` | Filter by severity |

### Other commands

```bash
ax setup     # Install Playwright, Chromium, Claude Code agent, and git pre-push hook
ax update    # Pull latest, rebuild, and reinstall globally
ax hook      # Install pre-push hook in current project (also done by ax setup)
```

### Exit codes

| Code | Meaning |
|------|---------|
| `0` | Score >= 80 (passing) |
| `1` | Score < 80 (failing) — use in CI/CD gates |

---

## Claude Code Agent

`ax setup` installs the **ax-auditor** agent at `~/.claude/agents/ax-auditor.md`, along with Playwright and Chromium for runtime analysis. It lets you audit and fix projects conversationally.

### Usage

In any Claude Code session:

```
@ax-auditor audit this project for accessibility
```

The agent will:
1. Run `ax audit` and generate the HTML report
2. Summarize the score and highlight critical issues
3. Offer to preview and apply auto-fixes
4. Re-audit after fixes to show improvement

### Example prompts

**General audit & fix:**
- *"Audit this project for accessibility"*
- *"Fix the accessibility issues"*
- *"Fix the MUST violations"*
- *"Audit just src/components/Header.tsx"*
- *"What accessibility rules do you check?"*
- *"Show me only MUST violations"*

**Color contrast (light + dark mode):**
- *"Check color contrast on this project"*
- *"Audit for contrast violations and fix what you can"*
- *"Check color contrast on http://localhost:3000 in both light and dark mode"*
- *"Check only dark mode contrast issues"*
- *"Check color contrast in src/styles/theme.css"*

**Running apps:**
- *"Scan http://localhost:3000 for accessibility issues"*
- *"Check contrast on http://localhost:8080 in dark mode"*

---

## Git Pre-Push Hook

`ax setup` (or `ax hook`) installs a git pre-push hook that runs a fast static accessibility audit before every push. If the score is below 80, the push is blocked.

```
$ git push origin main

  Running ax accessibility check...

  AX Audit Report
  ===============
  Overall Score: 65/100
  ...

  Accessibility score below 80. Push blocked.

  To fix automatically:  ax fix . --apply
  To see HTML report:    ax audit . --format html
  To skip this check:    git push --no-verify
```

| Command | What it does |
|---------|-------------|
| `ax hook` | Install the pre-push hook in the current project |
| `ax hook --remove` | Remove the pre-push hook |
| `git push --no-verify` | Push once without the check |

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

## Architecture

```
Your Project             Analyzers                    Scoring           Output
                    ┌─ HTML/JSX (Babel AST)  ─┐
HTML/JSX/CSS ──────>├─ CSS (PostCSS AST)      ├──>  MUST = -10  ──>  HTML Report
                    ├─ Component (JSX checks) │     SHOULD = -4      JSON
                    └─ Runtime DOM (Playwright)┘     MAY = -1         Text
                         Light + Dark mode               │
                                                    Fixers (18 rules)
                                                    Preview + Apply
```

### Project structure

```
ax/
├── src/
│   ├── cli.ts                        CLI entry point
│   ├── agent-template.ts             Claude Code agent definition
│   ├── analyzers/
│   │   ├── html-jsx-analyzer.ts      Static: Babel AST + regex
│   │   ├── css-analyzer.ts           Static: PostCSS AST
│   │   ├── component-analyzer.ts     Static: JSX cross-checks
│   │   └── runtime/
│   │       ├── runtime-dom-analyzer.ts   Playwright orchestrator
│   │       ├── browser-manager.ts        Browser lifecycle (light/dark)
│   │       ├── page-analyzer.ts          Per-page check runner
│   │       └── checks/
│   │           └── contrast-runtime.ts   Real computed contrast
│   ├── rules/categories/             92 rules in 13 category files
│   ├── fixers/registry.ts            18 auto-fix functions
│   ├── scoring/index.ts              Weighted scoring algorithm
│   └── report/html-reporter.ts       Visual HTML report generator
├── dist/                             Compiled output
└── package.json
```

---

## AX Team QA Checkpoint Mapping

The HTML report shows pass/fail for each of the AX team's 19 QA checkpoints:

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

## Tech Stack

| Component | Technology |
|-----------|-----------|
| Runtime | Node.js 18+ |
| Language | TypeScript 5+ |
| JSX Parser | @babel/parser + @babel/traverse |
| CSS Parser | PostCSS |
| Browser Testing | Playwright (Chromium, optional) |
| File Discovery | fast-glob |
| CLI | Commander |
| Color Math | Built-in WCAG luminance calculator |

---

## Migrating from v1.x (MCP server)

If you were using the MCP server version:

```bash
cd ax-skills && git pull && npm install && npm run build && npm install -g .
ax setup
```

`ax setup` automatically:
1. Installs Playwright + Chromium for runtime DOM analysis
2. Installs the agent at `~/.claude/agents/ax-auditor.md`
3. Removes the old MCP server config from `~/.claude.json`
4. Cleans old `mcp__ax-mcp__*` permissions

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

- [x] 92 rules across 13 categories
- [x] 18 auto-fixable rules
- [x] Runtime DOM analysis (Playwright, light + dark mode)
- [x] CLI + Claude Code agent
- [x] HTML report with browser auto-open
- [x] AX team 19-point QA checkpoint coverage
- [x] ARIA validation, form labels, table semantics
- [x] Deprecated element detection (marquee, blink)
- [x] Media caption checks (video, audio)
- [x] Parallel file scanning with batch processing
- [x] CSS variable resolution for dark mode contrast
- [ ] Vue & Angular template support
- [ ] SwiftUI accessibility checks
- [ ] CI/CD GitHub Action integration

---

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/new-rule`)
3. Add your rule to the appropriate category file in `src/rules/categories/`
4. Add detection logic to the relevant analyzer
5. Optionally add an auto-fixer in `src/fixers/registry.ts`
6. Run `npm run build` and test with `ax audit-file your-test.tsx`
7. Submit a pull request

---

## License

MIT

---

<div align="center">

Built for [Claude Code](https://claude.ai/code)

</div>
