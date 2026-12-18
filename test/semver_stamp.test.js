import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Release } from "../script/semver/release.js";
import { Version } from "../script/semver/version.js";
import { changelogText, versionIn, versionSource } from "../script/semver/stamp.js";
import { ROOT } from "./helpers.js";

const own = (name) => readFileSync(`${ROOT}/${name}`, "utf8");
const release = Release.plan({ latest: Version.parse("0.1.0"), fragments: [], date: new Date("2026-12-20T00:00:00Z") });

test("versionIn reads the package version", () => {
  assert.equal(versionIn('{"version": "3.4.5"}'), "3.4.5");
});

test("versionSource rewrites the package version", () => {
  assert.equal(JSON.parse(versionSource(own("package.json"), Version.parse("9.9.9"))).version, "9.9.9");
});

test("versionSource rewrites both lock versions and nothing else", () => {
  const before = JSON.parse(own("package-lock.json"));
  const after = JSON.parse(versionSource(own("package-lock.json"), Version.parse("9.9.9")));
  assert.equal(after.version, "9.9.9");
  assert.equal(after.packages[""].version, "9.9.9");
  before.version = after.version = before.packages[""].version = after.packages[""].version = "x";
  assert.deepEqual(after, before);
});

test("versionSource keeps npm's format apart from the version", () => {
  const source = own("package-lock.json");
  const round = versionSource(source, Version.parse(versionIn(source)));
  assert.equal(round, source);
  assert.equal(versionSource(own("package.json"), Version.parse(versionIn(own("package.json")))), own("package.json"));
});

test("changelogText inserts above the first release heading", () => {
  const text = changelogText("# Changelog\n\nIntro.\n\n## 0.1.0 - 2026-12-18\n\n- old\n", release);
  assert.equal(text, "# Changelog\n\nIntro.\n\n## 0.1.1 - 2026-12-20\n\n## 0.1.0 - 2026-12-18\n\n- old\n");
});

test("changelogText refuses a heading that exists", () => {
  assert.throws(() => changelogText("## 0.1.1 - 2026-12-20\n", release), /exists/);
  assert.throws(() => changelogText("# Changelog\n", release), /no release heading/);
});
