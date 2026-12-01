# gauntlet

Code-review skill for Claude Code. The skill is `skills/gauntlet/SKILL.md`, and each reviewer's checklist is in `skills/gauntlet/references/`.

Check: `node --test skills/gauntlet/scripts/test/*.test.mjs` and `cd skills/gauntlet/ui-lint && npm test`. Pass test files, not the folder: `node --test <dir>/` tries to load the folder as a module and fails.

## Gotchas

- The repo is MIT, but OWASP cheat sheets and the Rails guides are CC BY-SA 4.0, and Brakeman and Semgrep rule texts are under restrictive licenses. Write checklist entries in our own words, naming the APIs and citing the source; don't paste their prose.
- Check every version- or behavior-specific claim in a checklist (a framework default, a CVE fix version, what an API escapes) against the framework's source or changelog, not memory. The first draft of the stack checklists had nine wrong or stale claims, and each wrong claim makes reviewers flag safe code or clear unsafe code. Worked examples (a regex bypass string, a host that passes a check) get run, not reasoned about.
- An agent's file-writing tools can decode a literal `\u003c` in their input into `<`. After writing a backslash escape into a file, grep for it; if it was lost, write it from a script that builds the backslash with `chr(92)`.

- Script tests that build a throwaway git repo must ignore the developer's git config (`GIT_CONFIG_GLOBAL=/dev/null`, `commit.gpgsign=false`, `core.hooksPath=/dev/null`). Otherwise `git commit` fails on machines that sign commits or run global hooks. See `scripts/test/diff-filter.test.mjs`.
