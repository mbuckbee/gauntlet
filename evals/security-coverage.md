# What does Gauntlet add to the other reviews?

The unit is a distinct confirmed security issue on a reviewed PR. Use independent reports on one immutable input. Pool the general and dedicated security reviewers first. One issue found by all three contributes one shared catch. A report can qualify even if its original author described a correctness problem. Follow-up tests and fixes never earn discovery credit.

## Using the scorer

Run from the repo root with Node. Supply a private JSON export containing arrays named `runs` and `findings`. Use the inner data objects from every page. A caller can request the optional tracking handoff from the Gauntlet coordinator to populate its side. Keep repository details out of public fixtures.

```sh
node skills/gauntlet/scripts/review-coverage.mjs < comparison.json
node --test skills/gauntlet/scripts/test/review-coverage.test.mjs
```

The CLI prints separate Claude and Codex results. The Codex security pass can share Gauntlet's checklist, so the two environments are different experiments. In each environment the first 40 distinct eligible PRs count. Use the earliest eligible attempt for each PR, ordered by UTC timestamp with milliseconds plus an underscore and UUID (e.g. `2026-12-01T12:00:00.000Z_97afb361-c7bd-4cf8-aa73-ed37b06ecaba`). Compare releases and frameworks in separate slices of that fixed sample.

| Output | Interpretation |
| --- | --- |
| `eligible_prs` | Complete comparisons, including clean PRs. Zero means no measurement. |
| `gauntlet_only` | Confirmed issues absent from both other reports. |
| `builtin_only` | Confirmed issues reported by one or both other reviewers alone. |
| `shared` | Confirmed issues found by Gauntlet and at least one other reviewer. |
| `combined` | Sum of the three mutually exclusive counts. |
| `prs_with_added_security` | PRs with at least one additional Gauntlet discovery. |
| `by_severity`, `by_scope` | The same issue counts by canonical severity and by introduced, pre-existing or unknown scope. |
| `needs_validation` | Unresolved leads, excluded from confirmed totals. |
| `excluded_attempts` | Failed comparisons grouped by first exclusion reason. |

Report the raw counts and the fraction of eligible PRs with an additional discovery. Repeat findings across separate PRs can represent the same underlying bug. These counts measure observed coverage on the sample. They cannot determine how many issues every reviewer missed. Use escapes and independently verified preservation tests as separate evidence.

## Input contract

- Every run has a unique `run_id`, `repo`, integer `pr`, `attempt_id`, `cohort` of `coverage-v1`, `pass` of `pre_fix`, exact full `base_commit` and `commit`, `mode`, `tool`, `findings_count` and `scoring_complete`. The tools are `gauntlet`, `builtin`, `builtin_security` or `codex_gauntlet`, `codex_review`, `codex_security`. Both comparison reviewers run in `report_only` mode. Gauntlet may enter `fix` mode only after independent reports are sealed. Preserve the pre-repair input.
- Blind the scorer to authors, models, prior ratings and repairs. Give it shuffled neutral reports, locations and the original diff. Require a complete partition by underlying defect and affected path. Include distinct issues even when a single edit resolves several. Mark partial reviews and unmatched inputs incomplete.
- Each finding has a unique `finding_id`, its `run_id`, `blind_basis` of `diff`, `cluster_id` and `blind_matches` containing the finding IDs from all other runs in the cluster, or `[]` when there are none. Copy a consistent independent `security_verdict` to every member, using `confirmed`, `needs_validation`, `rejected` or null for non-security. Confirmed issues require `security_severity` of `critical`, `high`, `medium` or `low`. Keep this null otherwise. Use `security_scope` of `introduced`, `pre_existing` or `unknown`. Keep original classifications, decision, repair evidence and costs separately.
- Set `scoring_complete` to true only for complete, independently reviewed observations. Validate the stored IDs, counts and adjudications against the original reports. Run the CLI with `--validate-attempt` on that one readback before promotion. Only after a matching readback and one eligible comparison set `coverage_eligible` to true on its Gauntlet run. Use the default CLI for aggregate results. Never promote historical, incomplete or post-fix records.

## Release checks

Keep the full workflow as the control. In disposable copies of the same frozen inputs, vary one component at a time, such as a reviewer checklist or property testing. Keep the model, tool settings, scope and grader fixed. Compare additional confirmed findings by severity, false dismissals, regressions, tests reused, lines changed and measured cost. Include known positive cases, prior escapes and cases where the initial grade was too low. Do not disable security checks on live PRs. A cheaper configuration that loses a known security catch requires investigation before adoption.
