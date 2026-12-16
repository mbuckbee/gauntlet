# Code Quality Review

Before recommending a guard, retry, timeout or fallback, trace a real caller through existing protections and show what still fails. Check who owns recovery and what happens if an operation finishes late. Report a demonstrated defect even when the right repair is unclear.

1. **Redundant state**: state that duplicates existing state, cached values that could be derived, observers/effects that could be direct calls
2. **Parameter sprawl**: adding new parameters to a function instead of generalizing or restructuring existing ones
3. **Copy-paste with slight variation**: near-duplicate code blocks that should be unified with a shared abstraction
4. **Leaky abstractions**: exposing internal details that should be encapsulated, or breaking existing abstraction boundaries
5. **Stringly-typed code**: using raw strings where constants, enums (string unions), or branded types already exist in the codebase
6. **Unnecessary JSX nesting**: wrapper Boxes/elements that add no layout value — check if inner component props (flexShrink, alignItems, etc.) already provide the needed behavior
7. **Nested conditionals**: ternary chains (`a ? x : b ? y : ...`), nested if/else, or nested switch 3+ levels deep — flatten with early returns, guard clauses, a lookup table, or an if/else-if cascade
8. **Unnecessary comments**: comments explaining WHAT the code does (well-named identifiers already do that), narrating the change, or referencing the task/caller — delete; keep only non-obvious WHY (hidden constraints, subtle invariants, workarounds)
9. **Failure shown as an empty or zero result**: a failed fetch, query, API call or parse that a caller renders or reports as "0", "none", an empty list or a blank card instead of an error or unknown state. Look for `catch` blocks and `?? 0` / `|| []` / `rescue nil` fallbacks on data a person or a downstream tool will read as fact (dashboard stats, counts, digests, tool output). Trigger: make the source fail and see what the reader is shown. Also flag invented placeholder numbers or copy left where real data belongs.
10. **CI and scripts that pass when they should fail**: in workflow files and shell scripts, `|| true`, `continue-on-error: true` or `set +e` around a step whose failure matters; a `grep`/`test` whose exit status is inverted or ignored; a misspelled action input under `with:` (Actions only logs an "Unexpected input" warning and the step runs with the default); `needs:` or `if:` naming a job, output or event that doesn't exist, so the job silently skips; a secret transformed before printing (base64, substring, JSON), which defeats log masking. A third-party action pinned to a tag rather than a commit SHA is a `Nit` unless the job hands it secrets or a write token; then it's a security finding.

Structural and maintainability smells (file size, mode flags, wrong layer, duplication, reframings) belong to the Reuse & Structure reviewer; don't duplicate them here.
