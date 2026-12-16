# Security repair verification

Handle one finding at a time. Only the coordinator edits the project. Keep the three lists and apply the edit limits in `SKILL.md` before any repair.

## Choose the starting point

- **During review**, use the adjudicated finding and the refuter's tests. For Low findings the coordinator can design the pair. Reuse the result for duplicates of the same repair.
- **Standalone, before a fix**, take the finding, location, severity, security requirement and any known legitimate behavior from the caller. Check the source against the verdict rules in `security.md`. Run Phase 3's fresh refutation for Medium or above unless already done for this finding and source. Only repair confirmed issues. If the target or severity cannot be established, report the missing fact and stop.
- **Standalone, verification only**, take the exact pre-fix revision or snapshot, candidate and tests. Compare them without editing the working tree. Missing inputs make the result inconclusive. Never guess the baseline from the branch base or previous commit.

Keep the baseline immediately before each fix, including prior review edits. Use a pinned revision when it matches the relevant files. Otherwise preserve a private, isolated snapshot including relevant uncommitted and new files. Identify baseline and candidate by revision or content digest. Keep replay inputs available to the caller through final testing. Never rewind the working tree or discard user changes.

In repair mode, apply [the repair decision](repair-decision.md) before editing, including on standalone repairs and corrective attempts. Every confirmed severity requires repair or an explicit decision. Never relax the checks below. For report-only requests, stop after adjudication and report the proposed action without edits. Explicit verification-only runs skip repair selection and compare the supplied versions on disposable copies.

## Establish the pair

1. **Reproduction.** Assert the required security outcome through the affected interface. A named counterexample from a property test can serve as the reproduction.
2. **Preservation.** Find the closest supported case that should still succeed through the same control. Change only the relevant condition where possible. Assert the useful result so a blanket refusal cannot pass. Consult `What must keep working` in `REVIEW.md`, then existing contracts, callers and tests. Reuse a matching test.

Give each test's path, name, focused command and any new test code. Use isolated local fixtures, dummy identities and fakes for external services. Never use live customer data, credentials or deployed endpoints. Keep the same tests, inputs and environment on both versions. Confirm both assertions ran. A skip, setup error, timeout or unrelated failure proves nothing.

| Test | Pre-fix baseline | Candidate |
| --- | --- | --- |
| Reproduction | Fails for the reported reason | Passes |
| Preservation | Passes | Passes |

Run the baseline column before editing production code. If reproduction passes, recheck the path and test. If it still passes, leave the code alone and report the gap. If preservation already fails, establish a valid control before proceeding. Report unrelated pre-existing failures separately. Where no practical local test exists, explain why and distinguish source evidence from runtime proof. Classify gaps using the inconclusive rule below.

When the baseline matches, make the smallest permitted repair, run both tests again and keep them in the suite. In verification-only mode run both columns on disposable copies with the identical tests overlaid. If the reproduction still fails the repair is incomplete. If supported behavior passes before and fails after, record a regression even if later corrected. Never weaken assertions to obtain a pass.

## Final verification

After all edits confirm the pair still passes on the final candidate. In standalone mode do this before returning. For **Medium, High and Critical**, launch a fresh agent distinct from the reviewer, refuter and fixer. Give it only the requirement, relevant project rules, the two source snapshots, test pair, commands and instructions below. Omit prior verdicts, results and the fixer's explanation. For Low the coordinator checks the pair directly.

> Independently run the same two tests on isolated copies of the baseline and candidate with identical test overlays and dummy fixtures. Record all four outcomes and check the failure reason. Read the repair and affected callers. Determine whether it enforces the requirement and preserves legitimate use. Check any suspected regression against both versions. Return evidence, blockers and one verdict using the rules below. Never edit the originals or contact external services.

- **`verified`** requires all four expected outcomes, a sound repair and no demonstrated regression. Put the repair under **Fixed**.
- **`regression`** requires a supported behavior that worked before and breaks after. Keep the failing case. In repair mode correct the issue and repeat verification against the original baseline with a fresh verifier for Medium+. In verification-only mode report it immediately. Unresolved regressions at any severity go under **Needs a decision**.
- **`inconclusive`** covers missing evidence, an unavailable verifier, conflicting results or a repair that fails its requirement. State the precise blocker. An incomplete repair or unresolved confirmed finding of any severity goes under **Needs a decision** with severity and the verification gap. Put other verification gaps under **Couldn't verify**. Never substitute the fixer's review for an independent result.

If later edits could affect the result, invalidate the old verdict and repeat the check. For corrected or changed tests, replay both versions with the same updated pair. Stop and report if a correction cannot be made safely. Clean up only the private copies made for this check once the caller has finished its rechecks.

## Evidence for the caller

Attach one compact entry to each finding in its existing list. Include a stable finding ID or location, severity, requirement, baseline and candidate IDs, test names, observed outcomes and any blocker. Omit sensitive data, payloads and private paths from summaries.

- `reproduced_before_fix` and `passed_after_fix` refer to the reproduction test. `preservation_test_passed` requires success on both versions. Use booleans for observations and `null` for unknowns.
- `independent_verification` is the final independent verdict or `null` when independent review wasn't required. A required but unavailable verifier is `inconclusive`.
- `regression_caught` stays true if any attempt exposed a regression. Use false after a completed check with none, otherwise null.
- `verification_tokens` sums reported verifier usage across attempts. Use null if absent or incomplete. Never estimate.

Report the final candidate's outcomes even after a correction. The caller handles storage and merge decisions.
