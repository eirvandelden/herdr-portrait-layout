import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { after, test } from "node:test";
import { ROOT } from "./helpers.js";
import { GitFixture } from "./semver_helpers.js";

const fixture = new GitFixture();
after(() => fixture.cleanup());

test("publish refuses to run outside GitHub Actions", () => {
  fixture.merge("f", "patch");
  fixture.write("scratch.txt", "local work\n");
  const head = fixture.head();
  const env = { ...process.env };
  delete env.GITHUB_ACTIONS;
  const result = spawnSync("node", [`${ROOT}/script/semver/publish.js`], { cwd: fixture.work, env, encoding: "utf8" });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /only in GitHub Actions/);
  assert.equal(fixture.head(), head);
  assert.equal(fixture.read("scratch.txt"), "local work\n");
  assert.deepEqual(fixture.originTags(), []);
});
