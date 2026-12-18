import assert from "node:assert/strict";
import { test } from "node:test";
import { Release } from "../script/semver/release.js";
import { Level } from "../script/semver/level.js";
import { Version } from "../script/semver/version.js";

const DATE = new Date("2026-12-20T23:59:00Z");
const fragment = (path, level, sections = {}, steps = []) => ({
  path,
  level: Level.parse(level),
  sections: new Map(Object.entries(sections)),
  upgradingSteps: steps,
});
const plan = (fragments) => Release.plan({ latest: Version.parse("0.1.0"), fragments, date: DATE });

test("a patch fragment releases a patch", () => {
  assert.equal(plan([fragment("a.md", "patch")]).version.toString(), "0.1.1");
});

test("no fragment releases a patch", () => {
  assert.equal(plan([]).version.toString(), "0.1.1");
});

test("the highest level wins", () => {
  assert.equal(plan([fragment("a.md", "patch"), fragment("b.md", "minor")]).version.toString(), "0.2.0");
});

test("notes order Added, Changed, Fixed", () => {
  const release = plan([fragment("a.md", "minor", { Fixed: "- f", Added: "- a", Changed: "- c" })]);
  assert.equal(release.notes(), "## 0.2.0 - 2026-12-20\n\n### Added\n- a\n\n### Changed\n- c\n\n### Fixed\n- f\n");
});

test("notes number the upgrading steps continuously", () => {
  const release = plan([fragment("a.md", "major", {}, ["one"]), fragment("b.md", "major", {}, ["two"])]);
  assert.ok(release.notes().endsWith("### Upgrading\n1. one\n2. two\n"));
});

test("notes keep the continuation lines of a step", () => {
  const release = plan([fragment("a.md", "major", {}, ["run:\n   npm ci"])]);
  assert.ok(release.notes().includes("1. run:\n   npm ci\n"));
});

test("consumed lists the fragment paths", () => {
  assert.deepEqual(plan([fragment("a.md", "patch"), fragment("b.md", "patch")]).consumed(), ["a.md", "b.md"]);
});
