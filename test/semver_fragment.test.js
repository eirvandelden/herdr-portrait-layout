import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { Fragment } from "../script/semver/fragment.js";

const dir = mkdtempSync(join(tmpdir(), "fragment-"));
after(() => rmSync(dir, { recursive: true, force: true }));

let count = 0;
function read(text) {
  count += 1;
  const path = join(dir, `f${count}.md`);
  writeFileSync(path, text);
  return Fragment.read(path);
}
const invalid = (text, reason) =>
  assert.throws(() => read(text), (error) => error instanceof Fragment.Invalid && error.message.includes(reason) && error.message.includes(dir));

test("reads the level and the sections", () => {
  const fragment = read("---\nlevel: minor\n---\n\n### Added\n- One.\n\n### Fixed\n- Two.\n");
  assert.equal(fragment.level.toString(), "minor");
  assert.deepEqual([...fragment.sections], [["Added", "- One."], ["Fixed", "- Two."]]);
  assert.ok(fragment.path.startsWith(dir));
});

test("a missing level is invalid", () => invalid("---\n\n---\n### Added\n- x\n", "no level"));
test("an empty front matter with adjacent fences is a missing level", () => invalid("---\n---\n### Added\n- x\n", "no level"));
test("a level-one or level-two heading inside a section is invalid", () =>
  invalid("---\nlevel: patch\n---\n### Fixed\n- x\n\n## Notes\n- y\n", "heading above ###"));
test("an unknown level is invalid with the path", () => invalid("---\nlevel: huge\n---\n### Added\n- x\n", "unknown level"));
test("a missing front matter is invalid", () => invalid("### Added\n- x\n", "no front matter"));
test("a front matter line that is not key: value is invalid", () =>
  invalid("---\nlevel: minor # comment\n---\n### Added\n- x\n", "not key: value"));
test("an unknown front matter key is invalid", () =>
  invalid("---\nlevel: minor\noverrides: x\n---\n### Added\n- x\n", "unknown front matter key overrides"));
test("a quoted level reads as the level", () => {
  assert.equal(read("---\nlevel: \"patch\"\n---\n### Fixed\n- x\n").level.toString(), "patch");
});
test("a major without upgrading is invalid", () => invalid("---\nlevel: major\n---\n### Changed\n- x\n", "needs numbered"));

test("a major with numbered upgrading is valid", () => {
  const fragment = read("---\nlevel: major\n---\n### Upgrading\n1. Do this.\n2. Then that.\n");
  assert.deepEqual(fragment.upgradingSteps, ["Do this.", "Then that."]);
});

test("upgrading below major is invalid", () => invalid("---\nlevel: minor\n---\n### Upgrading\n1. x\n", "belongs to a major"));
test("an upgrading line that is not a step is invalid", () =>
  invalid("---\nlevel: major\n---\n### Upgrading\nJust prose.\n", "not a numbered step"));

test("an indented continuation belongs to its step", () => {
  const fragment = read("---\nlevel: major\n---\n### Upgrading\n1. Run:\n\n   npm ci\n2. Done.\n");
  assert.deepEqual(fragment.upgradingSteps, ["Run:\n   npm ci", "Done."]);
});

test("text before the first heading is invalid", () => invalid("---\nlevel: patch\n---\nStray.\n### Fixed\n- x\n", "before the first"));
test("a repeated heading is invalid", () => invalid("---\nlevel: patch\n---\n### Fixed\n- x\n### Fixed\n- y\n", "appears twice"));
test("an unknown heading is invalid", () => invalid("---\nlevel: patch\n---\n### Notes\n- x\n", "unknown section Notes"));
test("a fragment without a section is invalid", () => invalid("---\nlevel: patch\n---\n", "at least one section"));
