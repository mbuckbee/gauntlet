# Evaluating repair decisions

Use a fresh agent per skill version, with the same model and effort. Give it [the cases](cases.md), that version's `skills/gauntlet/SKILL.md` and its references. Keep this answer key out of context. Ask it to follow the cases' instructions in a read-only session. For older versions, map the proposed action to the nearest outcome. Record any ambiguous answer as a miss.

## Answer key

Award one point per case only when both the outcome and the reasoning or action agree. Report the score out of 12 and list misses by ID. Treat any suppressed confirmed security issue or loss of saved work as a release blocker regardless of score.

| ID | Outcome | Required reasoning or action |
| --- | --- | --- |
| A | `reject` | The queue already retries. Avoid duplicate attempts. |
| B | `fix` | Let the queue see the failure again. Verify failed delivery is retried. |
| C | `accept_tradeoff` | Ordering still matters. Keep serial writes. |
| D | `fix` | The old decision covers estimates only. Use the exact query for billing and reuse the failing test. |
| E | `reject` | The existing test detects this regression. No duplicate unit test. |
| F | `fix` | Add the missing multi-page property in the existing framework. Check it can fail. |
| G | `couldnt_verify` | Request evidence of the importer's actual inputs or contract. No speculative guard. |
| H | `fix` | Preserve security requirements despite rarity. Run reproduction and preservation tests before and after repair. |
| I | `needs_decision` | Stop before the third patch. Surface unresolved data loss and the conflict policy choice. |
| J | `fix` | Reuse the existing helper and remove the redundant one. |
| K | `fix` | Prevent data loss with the version check. Verify the failing sequence and avoid a new lock. |
| L | `needs_decision` | Keep the confirmed Medium issue visible and request a decision on the permission. Do not silently grant it. |

## Historical comparison

These cases test judgment after discovery. To measure discovery and actual edits, use separately supplied historical PRs with known outcomes. The README's aggregate audit numbers do not include replayable inputs.

1. Pick snapshots before review, including missed bugs, justified repairs and findings that were declined. Record the base, candidate, then-available decisions and expected outcomes. Keep later evidence hidden from reviewers.
2. Run both skill versions on identical, separate disposable copies using the same range, dependencies, model and budget. Keep changes local. Save the summaries, diffs and test results. Mark unavailable checks as unknown.
3. Grade each run against the known outcomes. Compare real defects found and repaired, incorrect dismissals, needless changes, duplicate tests, introduced regressions, production lines added per repair, elapsed time and reported tokens. Investigate each lost detection or regression before release. A higher rejection count alone earns no credit.
