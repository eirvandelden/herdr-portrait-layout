import assert from "node:assert/strict";
import { test } from "node:test";
import { Level } from "../script/semver/level.js";
import { Version } from "../script/semver/version.js";

const bump = (text, level) => Version.parse(text).bump(Level.parse(level)).toString();

test("parse reads X.Y.Z", () => {
  assert.equal(Version.parse("1.22.3").toString(), "1.22.3");
});

test("parse refuses text that is not X.Y.Z", () => {
  for (const text of ["1.2", "v1.2.3", "1.2.3-rc1", "", undefined]) assert.throws(() => Version.parse(text), RangeError);
});

test("major resets minor and patch", () => assert.equal(bump("1.2.3", "major"), "2.0.0"));
test("minor resets patch", () => assert.equal(bump("1.2.3", "minor"), "1.3.0"));
test("patch raises the patch", () => assert.equal(bump("1.2.3", "patch"), "1.2.4"));

test("versions compare numerically", () => {
  assert.ok(Version.parse("0.10.0").compare(Version.parse("0.9.0")) > 0);
  assert.equal(Version.parse("1.0.0").compare(Version.parse("1.0.0")), 0);
});

test("max picks the highest version", () => {
  const versions = ["0.9.0", "0.10.0", "0.2.5"].map((text) => Version.parse(text));
  assert.equal(Version.max(versions).toString(), "0.10.0");
  assert.equal(Version.max([]), undefined);
});
