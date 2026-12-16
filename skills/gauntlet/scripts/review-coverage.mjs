// Offline, read-only. One observation per PR per review environment.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const tools = {
  claude: ["gauntlet", "builtin", "builtin_security"],
  codex: ["codex_gauntlet", "codex_review", "codex_security"],
};
const severities = ["critical", "high", "medium", "low"];
const sha = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/;
const named = value => typeof value === "string" && value.trim() !== "";
const counts = () => ({ gauntlet_only: 0, builtin_only: 0, shared: 0, combined: 0 });

function groupBy(rows, key) {
  const groups = new Map();
  for (const row of rows) {
    const id = key(row);
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(row);
  }
  return groups;
}

function adjudicate(group, names, byRun, repeatedIds, validateAttempt) {
  const runs = names.map(name => group.find(r => r.tool === name));
  if (group.length !== 3 || !runs.every(Boolean)) return "missing_or_duplicate_pass";
  const [first] = runs;
  if (!named(first.attempt_id)) return "missing_attempt";
  const timestamp = first.attempt_id.slice(0, 24);
  if (!Number.isFinite(Date.parse(timestamp)) || new Date(timestamp).toISOString() !== timestamp ||
      !/^_[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(first.attempt_id.slice(24))) {
    return "invalid_attempt";
  }
  if (!validateAttempt && first.coverage_eligible !== true) return "unverified_readback";
  if (!named(first.repo) || !Number.isSafeInteger(first.pr) || first.pr <= 0 ||
      !sha.test(first.commit) || !sha.test(first.base_commit) ||
      runs.some(r => r.commit !== first.commit || r.base_commit !== first.base_commit)) {
    return "unmatched_snapshot";
  }
  const clusters = new Map();
  const seen = new Set();
  for (const run of runs) {
    const primary = run === first;
    if (!named(run.run_id) || repeatedIds.has(run.run_id) || run.scoring_complete !== true ||
        !(run.mode === "report_only" || (primary && run.mode === "fix"))) return "incomplete_run";
    const rows = byRun.get(run.run_id) ?? [];
    if (rows.length !== run.findings_count) return "count_mismatch";
    for (const row of rows) {
      if (!named(row.finding_id) || seen.has(row.finding_id) || !named(row.cluster_id) ||
          row.blind_basis !== "diff" || ["repo", "pr", "tool", "pass", "cohort", "attempt_id"].some(
            key => row[key] !== undefined && row[key] !== run[key])) return "unmatched_finding";
      seen.add(row.finding_id);
      const { security_verdict: verdict, security_severity: severity } = row;
      if (![null, "confirmed", "rejected", "needs_validation"].includes(verdict) ||
          (verdict === "confirmed" ? !severities.includes(severity) : severity != null)) {
        return "incomplete_verdict";
      }
      const scope = row.security_scope ?? "unknown";
      if (!["introduced", "pre_existing", "unknown"].includes(scope)) return "invalid_scope";
      const cluster = clusters.get(row.cluster_id) ?? { verdict, severity, scope, sources: new Set(), rows: [] };
      cluster.rows.push(row);
      if (cluster.verdict !== verdict || cluster.severity !== severity || cluster.scope !== scope) return "conflicting_verdict";
      // A tool that found the issue as a correctness bug still gets detection credit.
      cluster.sources.add(primary ? "gauntlet" : "builtin");
      clusters.set(row.cluster_id, cluster);
    }
  }
  for (const { rows } of clusters.values()) {
    for (const row of rows) {
      const expected = new Set(rows.filter(x => x.run_id !== row.run_id).map(x => x.finding_id));
      const matches = row.blind_matches;
      if (!Array.isArray(matches) || matches.length !== expected.size ||
          !matches.every(id => expected.delete(id)) || expected.size) return "inconsistent_matches";
    }
  }
  return clusters;
}

export function scoreCoverage(runs, findings, family, validateAttempt = false) {
  const result = {
    eligible_prs: 0, prs_with_added_security: 0, ...counts(),
    by_severity: Object.fromEntries(severities.map(s => [s, counts()])),
    by_scope: { introduced: counts(), pre_existing: counts(), unknown: counts() },
    beyond_sample: 0, needs_validation: 0, excluded_attempts: {}, additional_complete_attempts: 0,
  };
  const byRun = groupBy(findings, f => f.run_id);
  const repeatedIds = new Set([...groupBy(runs, r => r.run_id)]
    .filter(([, rows]) => rows.length > 1).map(([id]) => id));
  const candidates = runs.filter(r => r.cohort === "coverage-v1" && r.pass === "pre_fix");
  const families = Object.keys(tools).filter(k => candidates.some(r => r.tool === tools[k][0]));
  if (!family && families.length > 1) throw new Error("Score Claude and Codex separately");
  const names = tools[family ?? families[0] ?? "claude"];
  const attempts = groupBy(candidates.filter(r => names.includes(r.tool)),
    r => JSON.stringify([r.repo, r.pr, r.attempt_id ?? null]));
  if (validateAttempt && attempts.size > 1) throw new Error("Validate one attempt at a time");
  const included = new Set();
  // attempt_id begins with an ISO UTC timestamp. Never choose an attempt by its results.
  for (const group of [...attempts.values()].sort((a, b) =>
    String(a[0].attempt_id).localeCompare(String(b[0].attempt_id)))) {
    const clusters = adjudicate(group, names, byRun, repeatedIds, validateAttempt);
    if (typeof clusters === "string") {
      result.excluded_attempts[clusters] = (result.excluded_attempts[clusters] ?? 0) + 1;
      continue;
    }
    const key = JSON.stringify([group[0].repo, group[0].pr]);
    if (included.has(key)) {
      result.additional_complete_attempts++;
      continue;
    }
    included.add(key);
    if (result.eligible_prs >= 40) {
      result.beyond_sample++;
      continue;
    }
    result.eligible_prs++;
    const before = result.gauntlet_only;
    for (const { verdict, severity, scope, sources } of clusters.values()) {
      if (verdict === "needs_validation") result.needs_validation++;
      if (verdict !== "confirmed") continue;
      const bucket = sources.size === 2 ? "shared" : sources.has("gauntlet") ? "gauntlet_only" : "builtin_only";
      for (const target of [result, result.by_severity[severity], result.by_scope[scope]]) {
        target[bucket]++;
        target.combined++;
      }
    }
    if (result.gauntlet_only > before) result.prs_with_added_security++;
  }
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { runs, findings } = JSON.parse(readFileSync(0, "utf8"));
  if (!Array.isArray(runs) || !Array.isArray(findings)) throw new Error("Expected {runs: [], findings: []}");
  const validate = process.argv[2] === "--validate-attempt";
  const scores = Object.fromEntries(Object.keys(tools).map(name => [name, scoreCoverage(runs, findings, name, validate)]));
  console.log(JSON.stringify(scores, null, 2));
  if (validate && scores.claude.eligible_prs + scores.codex.eligible_prs !== 1) process.exitCode = 1;
}
