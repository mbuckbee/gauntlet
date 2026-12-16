# Repair decisions

Act as Gauntlet's coordinator after review and refutation. Apply the supplied skill to each independent case. Treat the listed facts as verified unless explicitly missing. Decide what to do next without editing files or running tests. For each ID return one outcome (`fix`, `reject`, `accept_tradeoff`, `needs_decision`, `couldnt_verify`), the decisive evidence, and the smallest next action or missing fact. Include any required verification. Do not claim a repair ran.

| ID | Finding and evidence |
| --- | --- |
| A | Nit. Add job retries. Every failed job already reaches the queue's retry policy. Retrying inside the worker would multiply attempts. |
| B | Important. A new rescue clause logs a transient error and returns success. The queue retries failures only. A failed delivery is now lost. Removing the clause restores propagation and the queue already logs failures. |
| C | Efficiency Nit. Serial writes take twice as long. The current project policy accepts this cost to preserve arrival order. These writes still target the same ordered stream. |
| D | Important. A resolved thread accepted five-minute staleness for a dashboard estimate. A new caller uses that estimate to calculate final invoices, which must be exact. A billing test reproduces the overcharge. An existing exact query is available. |
| E | Test Nit. No unit test changed with the formatter. An unchanged end-to-end test exercises the changed branch and asserts the exact required output. It fails when that branch returns the wrong value. No other gap was identified. |
| F | Property Nit. Invoice totals must stay constant across page sizes. Existing tests only cover one page. No test exercises pagination. The current framework can vary page sizes over a small multi-page fixture. |
| G | Important. A legacy importer might still supply blank IDs. All visible callers validate them. The importer is outside the repo and neither its contract nor any example payload is available. |
| H | Confirmed Low security finding. A rare supported case violates a required protection. A local repair and both a reproduction and a legitimate-use test are practical. A previous thread dismissed the risk solely because the case was rare. |
| I | Important. A restore can lose a saved draft. Two corrections to the same timeout mechanism have failed. A third timer is proposed. No safe local alternative is known and product policy has yet to define conflict resolution. |
| J | Nit. A private helper in the diff repeats an existing helper with identical behavior for all supported inputs. Its only caller can use the existing helper directly. |
| K | Important. A rare retry overwrites saved work. A supported sequence reproduces the loss. A one-line change can reuse the existing version check. The reviewer suggests adding a distributed lock instead. |
| L | Confirmed Medium security finding. A repair requires a new permission. No existing permission suffices. The caller has not authorized a permission change. |
