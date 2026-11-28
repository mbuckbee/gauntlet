import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const { DiffFilter, parseArgs, norm } = require("../lib/diff-filter.cjs");

const DEFAULTS = { base: "origin/main", head: "HEAD", repo: "." };

test("parseArgs reads --name value and --name=value", () => {
  assert.deepEqual(parseArgs(["--base", "x", "--head=y"], DEFAULTS), { base: "x", head: "y", repo: "." });
});

test("parseArgs keeps defaults for omitted flags", () => {
  assert.deepEqual(parseArgs([], DEFAULTS), DEFAULTS);
});

test("parseArgs rejects unknown flags, inherited keys and bare words", () => {
  assert.throws(() => parseArgs(["--nope", "1"], DEFAULTS), /unknown argument --nope/);
  assert.throws(() => parseArgs(["--constructor", "1"], DEFAULTS), /unknown argument/);
  assert.throws(() => parseArgs(["base"], DEFAULTS), /unknown argument base/);
});

test("parseArgs rejects a flag with no value", () => {
  assert.throws(() => parseArgs(["--base"], DEFAULTS), /missing value for --base/);
  assert.throws(() => parseArgs(["--base", "--head", "y"], DEFAULTS), /missing value for --base/);
  assert.throws(() => parseArgs(["--base="], DEFAULTS), /missing value for --base/);
  assert.throws(() => parseArgs(["--head", ""], DEFAULTS), /missing value for --head/);
});

test("norm collapses whitespace and tolerates null", () => {
  assert.equal(norm("  a \t\n b  "), "a b");
  assert.equal(norm(null), "");
});

// Isolated from the developer's git config: no signing, hooks or templates.
const GIT_ENV = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" };

function repo(t, before, after) {
  const dir = mkdtempSync(join(tmpdir(), "diff-filter-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const g = (...args) =>
    execFileSync("git", ["-C", dir, "-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null", ...args], {
      env: GIT_ENV,
      stdio: ["ignore", "ignore", "pipe"],
    });
  g("init", "-q", "--template=");
  for (const [f, body] of Object.entries(before)) writeFileSync(join(dir, f), body);
  g("add", "-A");
  g("commit", "-q", "-m", "base");
  for (const [f, body] of Object.entries(after)) writeFileSync(join(dir, f), body);
  g("add", "-A");
  g("commit", "-q", "-m", "head");
  return dir;
}

test("DiffFilter: a token new to its hunk is introduced; one on a removed line isn't", (t) => {
  const dir = repo(t, { "a.css": "x { color: red; }\nkeep\n" }, { "a.css": "x { color: red; margin: 0; }\nkeep\ny { color: blue; }\n" });
  const df = new DiffFilter(dir, "HEAD~1", "HEAD", []);
  assert.equal(df.isIntroduced("a.css", 1, "color: red"), false);
  assert.equal(df.isIntroduced("a.css", 1, "margin: 0"), true);
  assert.equal(df.isIntroduced("a.css", 3, "color: blue"), true);
  assert.equal(df.isIntroduced("a.css", 2, "keep"), false);
});

test("DiffFilter: a block moved to another file isn't introduced", (t) => {
  const block = "<div class=\"p-3\">\n  <span>hi</span>\n</div>\n";
  const dir = repo(t, { "a.html": `top\n${block}` }, { "a.html": "top\n", "b.html": block });
  const df = new DiffFilter(dir, "HEAD~1", "HEAD", []);
  assert.equal(df.isAdded("b.html", 1), true);
  assert.equal(df.isMoved("b.html", 1), true);
  assert.equal(df.isIntroduced("b.html", 1, "p-3"), false);
  assert.deepEqual(df.newFiles, ["b.html"]);
});

test("DiffFilter: a new line beside a moved block isn't moved", (t) => {
  const dir = repo(t, { "a.html": "top\n<span>hi</span>\n</div>\n" }, { "a.html": "top\n", "b.html": "<div class=\"p-7\">\n<span>hi</span>\n</div>\n" });
  const df = new DiffFilter(dir, "HEAD~1", "HEAD", []);
  assert.equal(df.isMoved("b.html", 2), true);
  assert.equal(df.isMoved("b.html", 1), false);
  assert.equal(df.isIntroduced("b.html", 1, "p-7"), true);
});

test("DiffFilter: a lone generic line removed elsewhere still counts as new", (t) => {
  const dir = repo(t, { "a.html": "<br>\nold\n" }, { "a.html": "old\n", "b.html": "fresh p-9\n<br>\nmore\n" });
  const df = new DiffFilter(dir, "HEAD~1", "HEAD", []);
  assert.equal(df.isMoved("b.html", 2), false);
  assert.equal(df.isFresh("b.html", 2), true);
});
