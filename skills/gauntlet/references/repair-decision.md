# Decide whether to repair

The coordinator makes this decision once per distinct finding after independent review. Use the evidence already gathered. A straightforward Nit such as deleting a verified unused import needs only a quick check. Revisit a decision if another edit changes its premise.

## Four questions

1. **What breaks?** For a runtime defect, trace a supported entry point through the events and guards to the observable harm. Include background jobs, old data and alternative callers. Separate verified facts from assumptions. For other findings, name the rule violated, work saved, complexity removed or behavior left untested.
2. **What already handles it?** Follow the path beyond the diff. Check callers, framework behavior, database constraints, queue configuration and downstream handling as relevant. A control must cover this exact path. An existing test can disprove a coverage gap but cannot protect production.
3. **What does the smallest adequate repair cost?** Compare leaving the code alone with removing code, reusing an existing facility or making a local change. For retries, timeouts, locks, caches, fallbacks, parsers or new abstractions, identify added state, ownership, cleanup and new failure modes. For asynchronous work, check cancellation and what happens if it finishes after a newer action.
4. **Has the team decided this?** Check applicable project rules, including any `Intentional trade-offs` in `REVIEW.md`, and resolved threads supplied by the caller. Use nearby comments or targeted history to clarify a specific ambiguity. Verify the rationale against current callers and constraints. Reopen a settled decision only with new evidence, such as a new caller that bypasses the old guard. A closed thread alone proves nothing.

## Choose one outcome

Apply the skill's edit limits and reviewer scope to each proposed repair. A costly or prohibited suggestion may have a simpler permitted alternative. Drop out-of-scope structural and UI suggestions as their checklists require. Merge duplicate suggestions for one repair while preserving independently affected paths.

| Outcome | When to use it | Action |
| --- | --- | --- |
| `fix` | The problem is established and a proportionate repair fits the scope. | Apply the smallest adequate change and verify it. |
| `reject` | Evidence disproves the finding, including an equivalent existing test for a claimed gap. | Skip the edit and retain the reason. |
| `accept_tradeoff` | A real, minor drawback is intentional or the repair creates greater harm. | Leave it alone and record the concrete trade-off. |
| `needs_decision` | A real issue requires a product, architecture or scope choice, or hits an edit limit. | Report the issue, consequence and smallest option under **Needs a decision**. |
| `couldnt_verify` | A necessary fact or reproduction is missing. | Report the exact gap under **Couldn't verify**. |

**Protect confirmed harm.** Confirmed security findings at every severity and demonstrated Important harm, including data loss, require a repair or an explicit decision. Cost, rarity and past acceptance cannot dismiss them. If a proposed repair is unsafe, look for a smaller one. If none is safe, keep the original finding visible. Security verdicts, `needs_validation` routing and verification requirements in the security procedure take precedence.

**Before adding a test**, name the behavior worth preserving and check which test would fail if it broke. Reuse a matching test across layers or extend the closest one for a missing case. A single example rarely covers a whole generated domain. Require a real invariant and a gap before adding a property. Keep required security test pairs and regression evidence.

**Before a third repair attempt on the same mechanism**, stop and reconsider the approach. Count the original implementation attempt and successive corrective patches together, including attempts recorded in supplied review history. Test runs alone don't count. Remove unnecessary complexity introduced by this review when safe. If a simpler approach is clear, reassess it against the original requirement and repeat verification. Otherwise stop patching, report the original issue and any regression under **Needs a decision**, and preserve the user's work.

## Examples

- The queue already retries an unacknowledged job. Reject a second retry loop. If a new handler acknowledges failures prematurely, fix that handler.
- A download on a slow link can legitimately take hours. Honor a documented decision against a total deadline. If a new path hangs indefinitely without making progress, investigate that distinct failure.
- A form test already asserts the exact invalid-input error. Skip a duplicate test. A second entry point with different validation may still need coverage.
