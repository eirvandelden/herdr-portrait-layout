import assert from "node:assert/strict";
import { after, test } from "node:test";
import { Repository } from "../script/semver/repository.js";
import { FakeRunner, GitFixture } from "./semver_helpers.js";

const fixture = new GitFixture();
after(() => fixture.cleanup());

test("two fragments release one minor version", () => {
  fixture.merge("small-fix", "patch", "### Fixed\n- The small fix.\n");
  fixture.merge("new-thing", "minor", "### Added\n- The new thing.\n");
  const runner = new FakeRunner(fixture.work);
  const repo = new Repository({ root: fixture.work, runner, clock: () => new Date("2026-12-20T12:00:00Z") });

  assert.equal(repo.publish().toString(), "0.2.0");

  assert.equal(fixture.gitIn(fixture.origin, "log", "-1", "--format=%s", "main").trim(), "Release 0.2.0");
  assert.equal(fixture.originRev("0.2.0"), fixture.originRev("main"));
  const changelog = fixture.originFile("main", "CHANGELOG.md");
  assert.match(changelog, /## 0\.2\.0 - 2026-12-20\n\n### Added\n- The new thing\.\n\n### Fixed\n- The small fix\./);
  assert.equal(JSON.parse(fixture.originFile("main", "package.json")).version, "0.2.0");
  const lock = JSON.parse(fixture.originFile("main", "package-lock.json"));
  assert.deepEqual([lock.version, lock.packages[""].version], ["0.2.0", "0.2.0"]);
  const files = fixture.gitIn(fixture.origin, "ls-tree", "-r", "--name-only", "main");
  assert.ok(!files.includes("changelog.d/small-fix.md") && !files.includes("changelog.d/new-thing.md"));
  assert.ok(runner.releases.includes("0.2.0"));
});
