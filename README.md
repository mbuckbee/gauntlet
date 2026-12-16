# Gauntlet

Gauntlet is a code review skill for [Claude Code](https://claude.com/claude-code). It runs reviewers in parallel on your diff, asks a second agent to challenge serious findings and weighs each proposed repair against its benefits and risks. When it can reproduce a bug locally, it reuses or adds a regression test.

In one PR, a dashboard card never turned red when CI failed. Gauntlet traced it to a CSS class that overrode the error style.

[Install Gauntlet](#install) · [Choose reviewers](#use) · [See the security repair preview](#security-repair-preview)

## How a review works

1. Gauntlet reads the diff and your repository's `REVIEW.md`, if present. Each reviewer gets the changed files and its own checklist, without the conversation that led to the change.
2. A fresh agent tries to disprove each Important finding and each confirmed security finding rated Medium or higher. It checks whether a real caller can trigger the problem and whether an existing safeguard already handles it.
3. The coordinator checks every remaining finding, including minor ones. It traces the failure, checks existing protections, considers the smallest adequate change and looks for relevant team decisions.
4. For a selected bug fix, Gauntlet runs a reproduction where practical. It checks for failure before the repair and success afterward. If the test already passes, Gauntlet reports the gap and leaves the code alone.
5. You get three lists. **Fixed** includes actual repairs and a separate tally of review decisions. **Needs a decision** covers unresolved risks and choices such as adding a permission. **Couldn't verify** names missing evidence such as a page the reviewer couldn't render.

Gauntlet edits your working tree. It can fix pre-existing defects in files you changed. You decide what to commit and merge.

### How Gauntlet decides what to fix

Suppose a reviewer asks for a retry loop in a worker. If the queue already retries failed jobs, a second loop could multiply deliveries. Gauntlet declines the suggestion. If the worker started reporting success after a failed delivery, Gauntlet fixes that failure path so the queue can retry.

The [repair decision](skills/gauntlet/references/repair-decision.md) also applies to test requests. An existing integration test may already catch the regression. A missing invariant across many inputs may still deserve a property test.

Before a third attempt to repair the same mechanism, Gauntlet reconsiders the approach. If a safe fix depends on a product or architecture choice, it reports the unresolved issue. Confirmed security findings and demonstrated serious harm always require a repair or an explicit decision.

See the [repair evaluation](evals/repair-decisions/README.md) for cases you can use to compare versions.

### Measuring additional security coverage

Run Gauntlet alongside the general and dedicated security reviewers. Give all three the same original diff and keep their reports independent. A separate scorer groups reports of the same issue, including cases where one reviewer described it as a correctness bug. A shared catch counts once in the combined total.

The [coverage scorer](evals/security-coverage.md) reports confirmed issues added by Gauntlet, found by both review paths, and found only by the other reviewers. It also breaks them down by severity and whether this PR introduced the problem. Post-fix checks still matter for verifying repairs and spotting regressions. They see a different stage of the code and stay outside the original comparison.

### Security checks by stack

The security reviewer loads [28 Rails checks](skills/gauntlet/references/security-rails.md) for Ruby and Rails changes and [23 JavaScript and TypeScript checks](skills/gauntlet/references/security-js.md) for JS and TS changes. A change that touches both stacks gets both lists.

For example, a Next.js page may check who can see a form. The reviewer also checks who can submit the action behind it. A confirmed finding needs evidence of who controls the input, which safeguard falls short and what harm follows.

### Property tests

Suppose a dashboard shows the total for all matching invoices above a paginated table. Changing the page size from 10 to 50 should leave that total alone. A test with only three invoices could pass even if the code sums just the first page.

Gauntlet's [test reviewer](skills/gauntlet/references/tests.md) looks for rules like this in risky code. Gauntlet tests them across generated inputs, reduces failures to small examples and checks the rule against the intended behavior. It uses the project's property testing library or a repeatable loop in the existing test framework.

## Results from 131 pull requests

The audit covered 12 repositories. It predates the security repair preview.

| Measure | Result |
|---|---|
| Real defects caught | 54, of which 34 were likely to cause harm within a month |
| Findings reported | 193 Important, 328 Nit and 41 Pre-existing, with at least 253 fixed in the same PR |
| Tests | 58% of the test lines in reviewed PRs were added after the first draft, and test files changed in 97 of the 131 PRs |
| False positives | 1 in a graded sample of 69 findings |
| Escapes | 9 defects in reviewed code needed a follow-up fix |

### Other bugs caught before merge

- A certificate-expiry alert that checked only part of each wildcard domain, so real outages would have gone unalerted.
- A staff login that looped until the browser gave up with "too many redirects".
- An admin endpoint that was exempt from CSRF protection. The hole was older than the PR, and the review still found it.

## Reviewers

| Reviewer | Runs | Checklist |
|---|---|---|
| Reuse & Structure | always | [structure.md](skills/gauntlet/references/structure.md) |
| Code Quality | always | [quality.md](skills/gauntlet/references/quality.md) |
| Efficiency | when the diff changes code | [efficiency.md](skills/gauntlet/references/efficiency.md) |
| Security | always | [security.md](skills/gauntlet/references/security.md), plus [security-rails.md](skills/gauntlet/references/security-rails.md) and [security-js.md](skills/gauntlet/references/security-js.md) when its stack rule matches the changed files |
| Test Coverage | when the diff changes code | [tests.md](skills/gauntlet/references/tests.md) |
| UI Drift | when the diff touches UI | [ui-drift.md](skills/gauntlet/references/ui-drift.md) |
| Accessibility | when the diff touches UI | [accessibility.md](skills/gauntlet/references/accessibility.md) |

A diff that changes only documentation (Markdown, plain text, images) skips Efficiency and Test Coverage.

## Install

Run these commands in Claude Code to install the plugin.

```
/plugin marketplace add mbuckbee/gauntlet
/plugin install gauntlet@gauntlet
```

The skill is then `/gauntlet:gauntlet`.

For the shorter `/gauntlet` command, install the personal skill in your shell.

```bash
mkdir -p ~/src ~/.claude/skills
git clone https://github.com/mbuckbee/gauntlet ~/src/gauntlet
ln -s ~/src/gauntlet/skills/gauntlet ~/.claude/skills/gauntlet
```

## Use

These examples use the plugin. For a personal install, replace `/gauntlet:gauntlet` with `/gauntlet`.

```text
/gauntlet:gauntlet                       # branch commits and uncommitted changes
/gauntlet:gauntlet origin/main...HEAD    # committed changes on this branch
/gauntlet:gauntlet security tests        # security and test coverage only
/gauntlet:gauntlet dead-code             # dead-code check only
```

You can combine a range with any of `structure`, `quality`, `efficiency`, `security`, `tests`, `ui-drift` and `accessibility`.

### Give reviewers project context

Create a `REVIEW.md` at the repository root. Describe failures a user would notice, what should still work and which files reviewers can skip. A billing app might include the following rules.

```markdown
## What failure looks like here
- A customer can read an invoice belonging to another account.

## What must keep working
- The invoice owner can still download the PDF after the invoice is paid.

## Intentional trade-offs
- Dashboard estimates may lag by five minutes. Final invoices must use exact totals.
```

The trade-offs section is optional. You can also supply resolved review threads when running Gauntlet. The coordinator checks whether a prior decision still applies after independent review. In this example, a new invoice calculator that uses the dashboard estimate would reopen the issue.

## Security repair preview

Gauntlet 1.2 includes the `verify-security-fix` workflow introduced in the 1.1 preview.

A fix that blocks every invoice download would pass the first rule above. The second rule catches the regression. Inspired by [Trail of Bits' patching playbook](https://blog.trailofbits.com/2026/12/08/a-patching-playbook-built-from-500-merged-fixes/), the preview pairs two tests for each locally testable security fix.

| Test | Before the fix | After the fix |
|---|---|---|
| Another account is denied access | Fails for the reported reason | Passes |
| The owner can download the paid invoice | Passes | Passes |

For Medium, High and Critical repairs, a fresh agent checks the change and reruns both tests on isolated copies. If the original state is missing or the tests cannot run, the verification stays inconclusive.

The preview also supports findings from other reviewers. Give `verify-security-fix` the finding, severity, required behavior and legitimate use before editing. To check an existing repair without changing it, provide the exact pre-fix revision or snapshot, the candidate and the tests.

## Setup

Gauntlet runs with no setup: the reviewers only need Claude Code and git. The tools below add exact, script-driven checks on top. Gauntlet skips a missing tool and reports it. The run doesn't fail, so install only the tools for your stack.

The commands use `$GAUNTLET` for the skill's folder:

- Plugin install: `~/.claude/plugins/cache/gauntlet/gauntlet/<version>/skills/gauntlet`
- Personal skill: `~/.claude/skills/gauntlet`

### JavaScript / TypeScript

For repos with a `package.json`: Next.js, React, Astro, plain CSS or CSS Modules.

| Tool | What it adds | Install |
|---|---|---|
| Node 20.19+ | Runs the lint and dead-code scripts | Your usual version manager |
| ui-lint (ESLint + stylelint, bundled config) | Exact UI drift candidates: inline styles, raw colors, emoji used as icons, missing alt text and labels | `cd $GAUNTLET/ui-lint && npx npm@11 ci` |
| knip | New dead code: exports, files and dependencies the branch orphans | Nothing to install. It runs the repo's own `knip` if present, otherwise `npx knip`. The repo needs its `node_modules` installed |

A plugin update replaces the plugin folder, including the installed lint packages. To install them once, clone this repo somewhere permanent and run `npx npm@11 ci` in its `skills/gauntlet/ui-lint`. Then point `UI_LINT_DIR` at that folder in the `env` block of `~/.claude/settings.json`.

### Rails

For repos whose `Gemfile` includes `rails`.

| Tool | What it adds | Install |
|---|---|---|
| Ruby and Bundler | Run the lint and dead-code scripts | Your usual version manager |
| [guardrails](https://github.com/meticulous/guardrails) (`ui_guardrails`) | Exact UI drift candidates in views, components, helpers, stylesheets and Stimulus controllers | `git clone https://github.com/meticulous/guardrails ~/.claude/vendor/guardrails && cd ~/.claude/vendor/guardrails && bundle install` |
| spoom | New dead code: methods, classes and constants the branch orphans | `BUNDLE_GEMFILE=$GAUNTLET/spoom/Gemfile bundle install` |

Set `GUARDRAILS_DIR` to keep the guardrails clone somewhere else. Spoom runs from gauntlet's own bundle, so don't add it to your app's Gemfile.

A Rails app that also has a `package.json` gets both dead-code tools. The knip row above applies to it too, and it needs Node.

### Any project with a UI

| Tool | What it adds | Install |
|---|---|---|
| chrome-devtools MCP server | The rendered accessibility pass: keyboard walk, focus handling, contrast from computed styles, axe-core | Add the server to Claude Code and have your dev server running |

Without it, the Accessibility reviewer does its static pass and lists what it couldn't render.

## Credits

- The repair decision draws on [Evil Martians’ four questions for AI review findings](https://evilmartians.com/chronicles/4-questions-to-ask-before-fixing-an-ai-reviewers-findings-and-the-humanness-of-saying-no).
- The UI drift checks are a framework-agnostic port of the static detectors in [meticulous/guardrails](https://github.com/meticulous/guardrails) (MIT), which the Rails lint script also runs directly.
- The structure checks fold in ideas from the `thermo-nuclear-code-quality-review` skill in pstack (MIT).

## License

MIT
