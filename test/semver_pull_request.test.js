import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { rmSync } from "node:fs";
import { after, test } from "node:test";
import { ROOT } from "./helpers.js";
import { FakeRunner, GitFixture } from "./semver_helpers.js";
import { Repository } from "../script/semver/repository.js";

const fixtures = [];
after(() => fixtures.forEach((fixture) => fixture.cleanup()));

const VALID = "---\nlevel: patch\n---\n### Fixed\n- Thing.\n";

function setup() {
  const fx = new GitFixture();
  fixtures.push(fx);
  return fx;
}

function branch(fx, change) {
  fx.git("checkout", "-q", "-b", "pr");
  change();
  fx.commitAll("pr change");
}

// Runs the entry the Fragments workflow runs.
function check(fx) {
  const result = spawnSync("node", [`${ROOT}/script/semver/fragments.js`, "main", "HEAD"], { cwd: fx.work, encoding: "utf8" });
  return { status: result.status, output: result.stdout + result.stderr };
}

test("editing a fragment fails", () => {
  const fx = setup();
  fx.merge("old", "patch");
  branch(fx, () => fx.write("changelog.d/old.md", VALID.replace("Thing", "Changed thing")));
  const { status, output } = check(fx);
  assert.equal(status, 1);
  assert.match(output, /changelog\.d\/old\.md: a pull request may add a fragment, never edit or delete one/);
});

test("deleting a fragment fails", () => {
  const fx = setup();
  fx.merge("old", "patch");
  branch(fx, () => rmSync(`${fx.work}/changelog.d/old.md`));
  assert.equal(check(fx).status, 1);
});

test("re-adding a released fragment fails", () => {
  const fx = setup();
  fx.merge("old", "patch");
  new Repository({ root: fx.work, runner: new FakeRunner(fx.work) }).publish();
  branch(fx, () => fx.write("changelog.d/old.md", VALID));
  const { status, output } = check(fx);
  assert.equal(status, 1);
  assert.match(output, /changelog\.d\/old\.md: a release already consumed this fragment/);
  assert.match(output, /rename the fragment/);
});

test("an invalid fragment fails with its path and reason", () => {
  const fx = setup();
  branch(fx, () => fx.write("changelog.d/bad.md", "---\nlevel: huge\n---\n### Fixed\n- x\n"));
  const { status, output } = check(fx);
  assert.equal(status, 1);
  assert.match(output, /changelog\.d\/bad\.md: unknown level "huge"/);
});

test("a valid added fragment passes", () => {
  const fx = setup();
  branch(fx, () => fx.write("changelog.d/new.md", VALID));
  assert.equal(check(fx).status, 0);
});

test("no fragment passes", () => {
  const fx = setup();
  branch(fx, () => fx.write("notes.txt", "other\n"));
  assert.equal(check(fx).status, 0);
});
