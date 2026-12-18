import assert from "node:assert/strict";
import { test } from "node:test";
import { Level } from "../script/semver/level.js";

test("parse names the three levels", () => {
  assert.deepEqual(["patch", "minor", "major"].map((name) => Level.parse(name).toString()), ["patch", "minor", "major"]);
  assert.ok(Level.parse("major").isMajor());
  assert.ok(!Level.parse("minor").isMajor());
});

test("parse refuses an unknown name", () => {
  assert.throws(() => Level.parse("huge"), Level.Invalid);
});

test("levels order patch below minor below major", () => {
  const [patch, minor, major] = ["patch", "minor", "major"].map((name) => Level.parse(name));
  assert.ok(patch.compare(minor) < 0 && minor.compare(major) < 0 && major.compare(patch) > 0);
  assert.equal(Level.max([minor, major, patch]).toString(), "major");
});

test("max of no level is undefined", () => {
  assert.equal(Level.max([]), undefined);
});
