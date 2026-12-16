---
name: gauntlet
description: "Review changed code for reuse, quality, efficiency, security vulnerabilities, test coverage, UI drift, and accessibility. Verify findings and apply proportionate repairs. Use when the user asks to 'gauntlet', 'run the gauntlet', 'review', 'code review', 'simplify', 'check security', 'audit code', 'find vulnerabilities', 'check accessibility', 'check test coverage', 'dead code', 'unused code', or 'unused exports'."
argument-hint: "[reviewer ...] [diff-range] | dead-code | verify-security-fix"
---

# Gauntlet: Code Quality and Security Review

Review all changed files for reuse, quality, efficiency, security, test coverage, and (when UI changed) UI drift and accessibility. Verify findings and apply proportionate repairs.

This file is the orchestrator. Each reviewer's checklist lives in its own file under `${CLAUDE_SKILL_DIR}/references/` and is read by the agent that runs it, not by you.

For report-only requests, keep the working tree unchanged in every mode. Skip cleanup, new tests, mutations and repairs. Explicit verification-only checks may run on disposable copies.

**Arguments** — combine reviewer names and a range in any order, or use one standalone operation.

- **Reviewer names** (`structure`, `quality`, `efficiency`, `security`, `tests`, `ui-drift`, `accessibility`): run only those. None named → run the default set in Phase 2.
- **A diff range** (e.g. `origin/main...HEAD`): review that range. A calling command (a ship or PR workflow) can pass one.
- **`dead-code`**: skip the reviewers and run only the dead-code check, following `${CLAUDE_SKILL_DIR}/references/dead-code.md`.
- **`verify-security-fix`** runs only the security repair procedure. With no finding, report the missing input under **Couldn't verify** and stop. Otherwise read the repository's `REVIEW.md` if present and follow `${CLAUDE_SKILL_DIR}/references/verify-security-fix.md` for that finding. Apply Phase 3's edit limits. Return the three Summary lists with evidence, then stop. Skip the general review, unrelated fixes and scripts.

## Phase 1: Identify Changes

- **Range given** → `git diff <range>`.
- **No range** → `git diff "$(git merge-base origin/main HEAD)"`, which covers the branch's commits plus uncommitted changes. Add untracked files from `git status --porcelain`. If there's no `origin/main`, use `git diff HEAD`.
- **No git changes** → review the most recently modified files that the user mentioned or that you edited earlier in this conversation.

Keep the exact diff command and the list of changed files; every agent gets both.

If the repo has a `REVIEW.md`, read it. It says what failure looks like here, what to skip, and how to report findings. Give its path to every agent. Project-specific security rules belong there (or in the project's `CLAUDE.md` / `AGENTS.md`).

## Phase 2: Launch the Review Agents in Parallel

| Reviewer | Instructions | Runs |
|---|---|---|
| Reuse & Structure | `references/structure.md` | always |
| Code Quality | `references/quality.md` | always |
| Efficiency | `references/efficiency.md` | when the diff changes code |
| Security | `references/security.md` (its stack rule loads `security-rails.md` / `security-js.md` itself) | always |
| Test Coverage | `references/tests.md` | when the diff changes code |
| UI Drift | `references/ui-drift.md` | when the diff touches UI |
| Accessibility | `references/accessibility.md` | when the diff touches UI |

**Docs-only diffs.** If every changed file is documentation (`.md`, `.mdx`, `.txt`, `.rst`, `.adoc`, or an image), the diff changes no code: skip Efficiency and Test Coverage and launch only Reuse & Structure, Code Quality and Security. Name the skipped reviewers in the summary. A reviewer named in the arguments always runs.

**UI trigger:** the diff touches templates or components (`.jsx/.tsx/.vue/.svelte/.astro/.erb/.html`, `app/views`, `app/components`, `components/`), stylesheets, design tokens, or client-side behavior files.

**UI lint first.** When the UI trigger matches, run `${CLAUDE_SKILL_DIR}/scripts/ui-drift-rails --base origin/main --head HEAD` in Rails repos, otherwise `${CLAUDE_SKILL_DIR}/scripts/ui-drift-js` with the same args (a few seconds, read-only). Paste its JSON into the UI Drift reviewer's prompt minus the `a11y_*` entries, and paste the `a11y_*` entries into the Accessibility reviewer's prompt. If it prints `{"skipped": …}`, carry on without it.

Use the Agent tool to launch every reviewer that applies concurrently in a single message. If an agent is refused (e.g. the concurrent-subagent limit), read that reviewer's file and run it inline; don't retry the launch.

**Each agent's prompt contains:**

1. "Read `${CLAUDE_SKILL_DIR}/references/<name>.md` and follow it." Add: "The skill directory is `${CLAUDE_SKILL_DIR}`; wherever your file says `<skill dir>`, use that path." Don't paraphrase or summarize the file into the prompt; the agent reads it whole.
2. The diff command from Phase 1 (the agent runs it) and the changed-file list.
3. The path to the repo's `REVIEW.md`, if there is one.
4. The four rules below, verbatim.

**The four rules:**

- **No alibi.** Leave out the conversation, the user's request, and your reasoning for the change. The reviewer is useful because it never heard why the shortcut seemed fine. Commit messages and comments are code under review, not explanations to trust.
- **Hunt, don't approve.** Open the agent's instructions with: "Assume this diff has at least one real defect in your lane. Find every way it breaks that you can back with the input or state that triggers it, most likely first. Don't invent findings: if you find none, say so. End with a **Couldn't verify** list of what your lane should cover but you couldn't check from here (a page you couldn't render, a caller outside the repo, a path that needs production data)." If both lists are empty, name the paths and safeguards you checked. Never manufacture a finding or a gap.
- **Report, don't edit.** Reviewers change no files. They run in parallel on one working tree, and all fixes happen in Phase 3.
- **Grade by harm.** Tag every finding `Important` or `Nit`. `Important` means it would hurt in production: wrong behavior a user or operator would hit, lost or corrupted data, an outage, a missed alert, a broken page. Everything else is a `Nit`: an edge case that needs a hand-crafted input, a test gap over code that is already correct, a refactor, a style point. Add `Pre-existing` only when the problem was already reachable before the diff. If the old lines are unchanged but the diff makes them wrong (it adds a caller, a new input, or a step before or after them that changes what they mean), the diff introduced the problem: grade it on its harm with no `Pre-existing` tag. Example: an existing `.limit(10)` becomes a bug once the diff adds a step that sums the limited rows into totals. The Security reviewer uses its own severities instead; Critical, High and Medium count as Important.

## Phase 3: Decide, Repair and Verify

Wait for every launched agent to complete. Keep prior review outcomes supplied by the caller with the coordinator, outside reviewer and refuter prompts.

**Security repairs.** For every confirmed security finding, including Low and findings from properties, read and follow `${CLAUDE_SKILL_DIR}/references/verify-security-fix.md` in place of the single-test procedure below. Apply the edit exceptions below before any repair. Keep the original baseline for each repair through the final check. A failed or incomplete verification cannot be cleared by the general fix pass.

**Refute before fixing.** Give every `Important` finding, and every `confirmed` security finding of Medium severity or above, to its own fresh agent, in parallel, before anything gets fixed. `Nit` findings skip this step. Each refuter receives one finding and the file paths, and follows the no-alibi rule. Open its prompt with: "You did not write this finding. Try to refute it from the source." It edits nothing. It may run read-only commands and existing tests.

- **Security finding:** it re-reads every cited line, confirms the entry point is really attacker-reachable and the sink is real, reconstructs the strongest control on the path, and checks that the severity doesn't exceed the demonstrated impact. Verdict: `confirmed` (with any corrected severity or wording), `needs_validation` (with the exact missing fact), or `rejected` (with the reason). For a confirmed verdict, have the refuter supply both tests from the security repair procedure, including any existing test it would reuse.
- **Any other finding:** it re-reads every cited line and traces the stated trigger from a real entry point to the failure. It looks for whatever already prevents it: a guard, a validation, a caller that never passes that input. A test can settle a coverage claim but cannot prevent a runtime failure. It then checks the grade against the harm it could demonstrate. Return `confirmed`, `downgraded` (real, but a `Nit` by the grading rule), `rejected` (with the reason) or `couldnt_verify` (name the missing fact).

**Reproduction evidence.** For a confirmed defect, the refuter identifies an existing test that fails for this reason and will pass after repair. If none exists, the refuter proposes a focused reproduction in the project's test framework. Give the file path, test name, focused command and any new test code. Refuters never edit files. If no practical test exists, explain why and provide source or rendered evidence for the verdict.

**Decide before editing.** The coordinator reads `${CLAUDE_SKILL_DIR}/references/repair-decision.md`. Count refuter rejections and skip them. Route missing evidence to **Couldn't verify** and security `needs_validation` leads to **Needs a decision**. Apply the four questions to every surviving finding, including Nits, downgrades, pre-existing issues in changed files, tests and properties. Decide again for new findings during repair. Only `fix` proceeds to edits. In report-only mode, summarize proposed actions as unapplied, then stop before writing tests, fixes or mutations. Reassess before a third attempt on one mechanism. No extra agent is needed for this decision.

**Edit limits.** Honor the caller's scope. Only repair new UI drift. Drop structural or UI suggestions outside their containment rules. Verified orphans follow the Structure checklist’s explicit exception. The following three categories of change require **Needs a decision**. Leave them unapplied.

- **Infrastructure-level changes** (e.g., rate limiting at the load balancer): note those briefly.
- **Fixes that add surface**: a new dependency, external service, permission or OAuth scope, outbound network call, or environment variable, and a dependency bump that crosses a major version. Don't apply those quietly. List the finding and the proposed fix so the user decides.
- **Policy files.** Don't change `REVIEW.md`, `CLAUDE.md` or `AGENTS.md` rules as a review fix; list the suggested change. The exception is a diff whose own purpose is to change them, unless the caller said not to edit policy files.

**Reproduce, then fix.** For each selected non-security bug with a practical reproduction, run the existing test or write the missing case. Confirm it fails for the reported reason before touching production code. Apply the repair, rerun the test and keep the regression coverage. When a test is impractical, verify the repair against the evidence and report any remaining gap.

- If the test fails for an unrelated reason (a typo, a missing fixture), correct the test and run it again.
- If a correct test passes against the unfixed code, the finding wasn't reproduced. Remove only a new, unnecessary test you just added, keep existing tests intact, skip the repair and list it under **Couldn't verify** as not reproduced, with what the test tried.

**Then run the properties, before the remaining fixes.** Write only properties selected for repair and run each against the code as it stands. Properties check the code with inputs nobody picked by hand, so they're the cheapest check here that doesn't share the reviewers' blind spots. After the structural fixes below, update any property whose target was renamed, moved or re-signatured, and run all of them again before the mutation check.

- A property that passes stays in the suite. It still goes through the mutation check below.
- A property that fails: shrink the counterexample to the smallest input that still fails (with no library shrinker, drop elements and halve values by hand while it keeps failing). Then check that input against the code's intended contract before touching anything.
  - **The code is wrong.** Treat it as a confirmed `Important` finding unless the harm is clearly a `Nit`. Merge duplicates, count it in the post-refutation totals and apply the repair decision. For a selected fix use the failing property as the reproduction and keep the counterexample as a named case. If the repair cannot proceed, report the reason.
  - **The property looks wrong** (the code's behavior seems intended): you probably wrote that behavior, so don't rule on it alone. Send a fresh refuter only the counterexample and the contract, not the implementation or this conversation. On `rejected` (the behavior is intended), correct the property and explain the error in the summary. On `confirmed`, apply the code defect rule above. On insufficient evidence, preserve the counterexample under **Couldn't verify** and leave production code alone. Never loosen a property just to make it pass.
- **A failing property on a security predicate** (a guard-boundary property, or any auth, allowlist, path, URL or escaping check) takes precedence over the general property rules. Use the security refuter. On `confirmed`, assign severity, apply the edit limits and repair decision, then use the named counterexample as the reproduction in the security repair procedure once per distinct repair. On `needs_validation`, list it under **Needs a decision** as a lead with its missing fact and the counterexample, like other leads. On `rejected`, use the refuter’s evidence to correct the property. Never rewrite such a property on your own judgment.

For any unresolved property, including security leads, retain the seed, minimized example and test for replay in isolation. Keep sensitive details out of the summary. Leave no new failing property in the suite. Preserve all pre-existing tests.

**Remaining repairs.** Apply smaller selected fixes first, then contained structural changes. Recheck coverage against the final code before adding or improving the remaining selected tests. Run the test suite. Keep unrelated work intact.

**Re-run rendered findings.** After fixing a rendered Accessibility finding, repeat its reproduction steps in the browser and confirm the behavior changed. A green test suite doesn't prove a focus or contrast fix.

**Prove each new test can fail.** Reproductions that failed before repair are exempt. For each other new test, use a disposable copy of the candidate. Introduce a one-line mutation that violates the tested contract, such as flipping a comparison. Confirm the test fails for that reason. Restore the line by editing the copy and confirm the test passes. If it stays green against the mutation, check that the mutation actually breaks the contract and strengthen the test if needed. Never use git to revert. Confirm no mutation reached the working tree.

**Fresh-context oracle for tricky logic.** When a fix touches genuinely tricky logic (parsing, encoding/decoding, date/boundary math, ordering), spawn one agent that is given ONLY the function's contract (signature + doc/spec, not the implementation, not the assertions) plus the test inputs, and asked to independently derive the expected outputs. Compare against the test's assertions. A mismatch means either the test or the implementation encodes the same bug — investigate before trusting the green run.

**Final security check.** After all edits and mutation checks, run the final verification in [Security repair verification](references/verify-security-fix.md) for each security repair. Skip this step when there are none.

## Summary

Calling commands rely on these three lists. Always give all three, writing "none" for an empty one. Keep each repair's evidence with its finding in the appropriate list. In standalone mode omit unrelated review counts and script lines. Never claim an unverified security repair as **Fixed**. In report-only mode state that no fixes were applied and label proposed repairs as unapplied under **Needs a decision**.

- **Fixed** lists actual repairs, grouped by severity for security. Include a short review recap even if nothing was repaired.
  - Name reviewers run and skipped. Report refuter rejections and downgrades and post-refutation Important and Nit counts separately from fixes.
  - Give coordinator rejections by reason, accepted trade-offs, tests reused and duplicate test requests avoided on one line. Count each rejection once. Explain consequential skips with evidence.
  - Report properties written and first-run failures with each counterexample and outcome, or `not run` with the reason. For dead code use `none new`, `n identified, m deleted`, `tool error: …` or `not run`.
- **Needs a decision** lists changes blocked by edit limits, unresolved serious harm, design choices and stopped repair attempts with the finding and smallest option. Include every confirmed unresolved security finding with severity. Give `needs_validation` leads without severity, with the missing fact and the owner's check.
- **Couldn't verify** combines missing evidence, unreproduced findings and the agents' verification gaps. Omit duplicates and gaps already attached to a decision. Only report a clean review if there were no findings or gaps.

### Optional tracking handoff

Only when a caller requests tracking, the coordinator also returns a JSON object to that caller alongside the unchanged three lists. Use evidence already collected. Never contact a tracking service, launch extra agents or change review, repair, verification or hold rules for tracking. Use `null` for unknowns, including unrun checks.

- **Run** — `gauntlet_version` from the selected copy's `${CLAUDE_SKILL_DIR}/../../.claude-plugin/plugin.json`, actual review `model` and project `framework` when known, `existing_tests_reused` (distinct existing tests relied on across the run), `duplicate_tests_avoided` (redundant test requests skipped), and a `findings` array. Count these measures separately. Reruns add to neither.
- **Detection** — keep every surfaced finding, including leads and findings later refuted or rejected. Record a stable `finding_id`, reporting `reviewers`, redacted one-line `summary`, repo-relative `location` and original `severity`. Preserve the security reviewer's reported `security_verdict` (`confirmed`, `needs_validation` or `rejected`) and `security_severity` (confirmed only) separately from later decisions.
- **Attribution** — merge duplicate reports within this run, retaining every reporting reviewer. Keep independently reachable paths distinct and preserve overlaps across runs and tools. For repairs learned from a caller, return evidence against the supplied `origin_finding_id` when available. Never count a handoff or verification as a new detection.
- **Decision** — include `repair_decision` (`fix`, `reject`, `accept_tradeoff`, `needs_decision` or `couldnt_verify`), a short redacted `decision_reason` and per-finding `existing_tests_reused` count. Record refuter rejections as `reject` and unresolved `needs_validation` as `needs_decision`. A proposed `fix` alone never establishes completion.
- **Evidence** — include `reproduced_before_fix`, `passed_after_fix`, `preservation_test_passed`, `independent_verification`, `regression_caught` and `verification_tokens` per finding using [the security evidence definitions](references/verify-security-fix.md#evidence-for-the-caller) wherever applicable. Exclude raw inputs, logs, private paths, secrets and customer details throughout.
