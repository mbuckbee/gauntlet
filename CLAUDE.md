# gauntlet

Code-review skill for Claude Code. The skill is `skills/gauntlet/SKILL.md`, and each reviewer's checklist is in `skills/gauntlet/references/`.

Check: `node --test skills/gauntlet/scripts/test/*.test.mjs` and `cd skills/gauntlet/ui-lint && npm test`. Pass test files, not the folder: `node --test <dir>/` tries to load the folder as a module and fails.

## Gotchas

- Script tests that build a throwaway git repo must ignore the developer's git config (`GIT_CONFIG_GLOBAL=/dev/null`, `commit.gpgsign=false`, `core.hooksPath=/dev/null`). Otherwise `git commit` fails on machines that sign commits or run global hooks. See `scripts/test/diff-filter.test.mjs`.
