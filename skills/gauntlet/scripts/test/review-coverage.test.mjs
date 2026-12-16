import { test } from "node:test";
import assert from "node:assert/strict";
import { scoreCoverage } from "../review-coverage.mjs";

const builtin = ["gauntlet", "builtin", "builtin_security"];
const codex = ["codex_gauntlet", "codex_review", "codex_security"];

const attempt = day => `2026-12-${day}T12:00:00.000Z_97afb361-c7bd-4cf8-aa73-ed37b06ecaba`;

function trio(clusters = [[], [], []], tools = builtin, pr = 1) {
  const runs = tools.map((tool, i) => ({
    cohort: "coverage-v1", attempt_id: attempt("01"), coverage_eligible: i === 0, run_id: `${pr}-${tool}`, repo: "example/app", pr, tool,
    pass: "pre_fix", mode: i === 0 ? "fix" : "report_only",
    base_commit: "a".repeat(40), commit: "b".repeat(40),
    findings_count: clusters[i].length, scoring_complete: true,
  }));
  const findings = runs.flatMap(({ run_id }, i) => clusters[i].map((cluster_id, j) => ({
    run_id, finding_id: `${run_id}-${j}`, blind_basis: "diff", cluster_id,
    security_verdict: "confirmed", security_severity: "high",
  })));
  for (const row of findings) {
    row.blind_matches = findings.filter(x => x.cluster_id === row.cluster_id && x.run_id !== row.run_id)
      .map(x => x.finding_id);
  }
  return { runs, findings };
}

function check({ runs, findings }, expected) {
  const result = scoreCoverage(runs, findings);
  const totals = {
    eligible_prs: 0, gauntlet_only: 0, builtin_only: 0, shared: 0,
    combined: 0, prs_with_added_security: 0, ...expected,
  };
  for (const [key, value] of Object.entries(totals)) assert.equal(result[key], value, key);
}

test("ordinary and security reviews form a union, counting each confirmed issue once", () => {
  const sample = trio([["a", "a", "b", "c", "d"], ["c", "e", "f"], ["d", "f", "g"]]);
  Object.assign(sample.findings[3], { category: "quality", outcome: "deferred", fix_credit: false });
  check(sample, {
    eligible_prs: 1, gauntlet_only: 2, builtin_only: 3, shared: 2,
    combined: 7, prs_with_added_security: 1,
  });
});

test("only confirmed issues count, even when the tool reports a fix", () => {
  const sample = trio([["a", "b", "c"], [], ["d"]]);
  for (const [i, verdict] of ["needs_validation", "rejected", null].entries()) {
    Object.assign(sample.findings[i], {
      security_verdict: verdict, security_severity: null, outcome: "fixed", fix_credit: true,
    });
  }
  check(sample, { eligible_prs: 1, builtin_only: 1, combined: 1 });
});

test("a complete clean trio contributes to the denominator", () => {
  check(trio(), { eligible_prs: 1 });
});

test("extra passes cannot change the original comparison", () => {
  const sample = trio();
  for (const pass of ["post_fix", "pre_fix_repeat"]) {
    sample.runs.push({ ...sample.runs[0], run_id: pass, pass, findings_count: 1 });
    sample.findings.push({ ...trio([[pass], [], []]).findings[0], run_id: pass, finding_id: pass });
  }
  check(sample, { eligible_prs: 1 });
});

test("Codex has its own matching trio and cannot fill a missing builtin review", () => {
  check(trio([["a"], [], ["a"]], codex), { eligible_prs: 1, shared: 1, combined: 1 });
  check(trio([["a"], [], []], ["gauntlet", "builtin", "codex_security"]));
});

for (const [reason, change] of [
  ["invalid timestamp", ({ runs }) => runs.forEach(run => { run.attempt_id = "bad"; })],
  ["missing attempt", ({ runs }) => runs.forEach(run => delete run.attempt_id)],
  ["separate attempts", ({ runs }) => { runs[1].attempt_id = attempt("02"); }],
  ["failed readback", ({ runs }) => { runs[0].coverage_eligible = false; }],
  ["split shared issue", ({ findings }) => { findings[0].cluster_id = "split"; }],
  ["lost reciprocal match", ({ findings }) => { findings[0].blind_matches = []; }],
  ["missing security run", ({ runs }) => runs.pop()],
  ["unscored review", ({ runs }) => { runs[1].scoring_complete = false; }],
  ["missing finding", ({ findings }) => findings.pop()],
  ["different head", ({ runs }) => { runs[1].commit = "c".repeat(40); }],
  ["different base", ({ runs }) => { runs[2].base_commit = "c".repeat(40); }],
  ["legacy cohort", ({ runs }) => runs.forEach(run => delete run.cohort)],
  ["post-fix review", ({ runs }) => { runs[2].pass = "post_fix"; }],
  ["repeat review", ({ runs }) => { runs[2].pass = "pre_fix_repeat"; }],
]) {
  test(`${reason} cannot give Gauntlet a win`, () => {
    const sample = trio([["a", "b"], ["a"], []]);
    change(sample);
    check(sample);
  });
}

test("replays keep the first complete comparison, even if a later one would win", () => {
  const first = trio();
  const retry = trio([["extra"], [], []]);
  first.runs.forEach(r => { r.attempt_id = attempt("01"); });
  retry.runs.forEach(r => { r.run_id += "-2"; r.attempt_id = attempt("02"); });
  retry.findings[0].run_id += "-2";
  const result = scoreCoverage([...retry.runs, ...first.runs], retry.findings);
  assert.equal(result.eligible_prs, 1);
  assert.equal(result.combined, 0);
  assert.equal(result.additional_complete_attempts, 1);
});

test("identical cluster ids in separate PRs do not collide", () => {
  const a = trio([["x"], [], []]);
  const b = trio([[], ["x"], []], builtin, 2);
  const result = scoreCoverage([...a.runs, ...b.runs], [...a.findings, ...b.findings]);
  assert.equal(result.eligible_prs, 2);
  assert.equal(result.by_severity.high.gauntlet_only, 1);
  assert.equal(result.by_severity.high.builtin_only, 1);
  assert.equal(result.combined, 2);
});

test("ambiguous evidence cannot establish an exclusive discovery", () => {
  for (const change of [
    { security_severity: "low" }, { blind_basis: "none" }, { cluster_id: null },
    { security_verdict: "needs_validation", security_severity: null }, { repo: "other" },
  ]) {
    const sample = trio([["a"], ["a"], []]);
    Object.assign(sample.findings[1], change);
    check(sample);
  }
});

test("validate one attempt before promotion without counting it in the published sample", () => {
  const { runs, findings } = trio([["new", "old"], ["old"], []]);
  runs[0].coverage_eligible = false;
  for (const f of findings) f.security_scope = f.cluster_id === "new" ? "introduced" : "pre_existing";
  const result = scoreCoverage(runs, findings, "claude", true);
  assert.equal(result.eligible_prs, 1);
  assert.equal(result.by_scope.introduced.gauntlet_only, 1);
  assert.equal(result.by_scope.pre_existing.shared, 1);
  assert.equal(scoreCoverage(runs, findings).eligible_prs, 0);
});

test("sample size is capped after distinct PRs, with simultaneous late arrivals visible", () => {
  const runs = Array.from({length: 41}, (_, i) => trio(undefined, builtin, i + 1).runs).flat();
  const result = scoreCoverage(runs, []);
  assert.equal(result.eligible_prs, 40);
  assert.equal(result.beyond_sample, 1);
});
