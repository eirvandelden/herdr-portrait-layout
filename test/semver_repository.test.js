import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, test } from "node:test";
import { Repository } from "../script/semver/repository.js";
import { Shell } from "../script/semver/shell.js";
import { FakeRunner, GitFixture } from "./semver_helpers.js";

const DATE = new Date("2026-12-20T12:00:00Z");
const MAJOR = "### Changed\n- Broke it.\n\n### Upgrading\n1. Fix it.\n2. Then this.\n";
const fixtures = [];
after(() => fixtures.forEach((fixture) => fixture.cleanup()));

function setup(options) {
  const fx = new GitFixture(options);
  fixtures.push(fx);
  const runner = new FakeRunner(fx.work);
  const repo = new Repository({ root: fx.work, runner, clock: () => DATE });
  return { fx, runner, repo };
}

const shaOf = (fx, subject) => fx.git("log", "--format=%H %s").split("\n").find((line) => line.endsWith(subject)).split(" ")[0];
const subjects = (fx, ref) => fx.gitIn(fx.origin, "log", "--format=%s", ref).split("\n").filter(Boolean);

function releaseCommit(fx, version, section = true) {
  const heading = section ? `## ${version} - 2026-12-19\n\n### Fixed\n\n- Thing ${version}.\n\n` : `Mention of ${version}.\n\n`;
  fx.write("CHANGELOG.md", fx.read("CHANGELOG.md").replace("## 0.1.0", `${heading}## 0.1.0`));
  const sha = fx.commitAll(`Release ${version}`);
  fx.git("push", "-q", "origin", "main");
  return sha;
}

test("unreleased is true before any release commit", () => {
  assert.equal(setup().repo.isUnreleased(), true);
});

test("a merge without a fragment releases a patch", () => {
  const { fx, repo } = setup();
  assert.equal(repo.publish().toString(), "0.1.1");
  assert.deepEqual(fx.originTags(), ["0.1.0", "0.1.1"]);
  assert.equal(JSON.parse(fx.originFile("main", "package.json")).version, "0.1.1");
});

test("a minor merge releases the next minor and deletes the fragment", () => {
  const { fx, repo } = setup();
  fx.merge("feature", "minor", "### Added\n- A thing.\n");
  assert.equal(repo.publish().toString(), "0.2.0");
  assert.throws(() => fx.originFile("main", "changelog.d/feature.md"));
  assert.ok(fx.originFile("main", "CHANGELOG.md").includes("## 0.2.0 - 2026-12-20\n\n### Added\n- A thing."));
});

test("a major fragment releases the next major with its upgrading steps", () => {
  const { fx, repo, runner } = setup();
  fx.merge("breaking", "major", MAJOR);
  assert.equal(repo.publish().toString(), "1.0.0");
  const notes = runner.created().find(([tag]) => tag === "1.0.0")[1];
  assert.ok(notes.includes("### Upgrading\n1. Fix it.\n2. Then this."));
});

test("fragments from several merges share one release", () => {
  const { fx, repo } = setup();
  fx.merge("a", "patch");
  fx.merge("b", "minor", "### Added\n- B.\n");
  assert.equal(repo.fragments().length, 2);
  assert.equal(repo.publish().toString(), "0.2.0");
  const changelog = fx.originFile("main", "CHANGELOG.md");
  assert.ok(changelog.includes("- B.") && changelog.includes("- Something."));
});

test("the readme in changelog.d is not a fragment", () => {
  const { repo } = setup();
  assert.deepEqual(repo.fragments(), []);
});

test("a second merge after a release makes a second release", () => {
  const { fx, repo } = setup();
  repo.publish();
  fx.git("pull", "-q", "origin", "main");
  fx.merge("later", "patch");
  assert.equal(repo.publish().toString(), "0.1.2");
});

test("the release notes keep the ### subsections of the section", () => {
  const { fx, repo, runner } = setup();
  fx.merge("f", "patch");
  repo.publish();
  const [, notes] = runner.created().find(([tag]) => tag === "0.1.1");
  assert.ok(notes.startsWith("## 0.1.1 - 2026-12-20") && notes.includes("### Fixed\n- Something."));
});

test("the bootstrap tags the commit that introduced the package version, not HEAD", () => {
  const { fx, repo } = setup({ order: ["changelog", "package", "other"] });
  const introduced = shaOf(fx, "chore: package");
  repo.publish();
  assert.equal(fx.originRev("0.1.0"), introduced);
  assert.notEqual(introduced, fx.head());
});

test("the bootstrap tags the commit that adds the changelog section when the version came first", () => {
  const { fx, repo } = setup();
  repo.publish();
  assert.equal(fx.originRev("0.1.0"), shaOf(fx, "docs: changelog"));
});

test("the bootstrap release holds that commit's changelog section", () => {
  const { repo, runner } = setup();
  repo.publish();
  const [tag, notes] = runner.created()[0];
  assert.equal(tag, "0.1.0");
  assert.ok(notes.startsWith("## 0.1.0 - 2026-12-18") && notes.includes("### Notes\n\n- A note."));
});

test("the bootstrap release comes before the first bump", () => {
  const { fx, repo, runner } = setup();
  fx.merge("f", "minor", "### Added\n- X.\n");
  repo.publish();
  assert.deepEqual(runner.created().map(([tag]) => tag), ["0.1.0", "0.2.0"]);
});

test("the bootstrap refuses when no commit introduces the version", () => {
  const { repo } = setup({ order: ["package", "other"] });
  assert.throws(() => repo.publish(), /no commit introduces 0\.1\.0/);
});

test("a merge commit history releases and bootstraps like a linear one", () => {
  const { fx, repo } = setup();
  fx.git("checkout", "-q", "-b", "feature");
  fx.write("changelog.d/feature.md", "---\nlevel: minor\n---\n### Added\n- F.\n");
  fx.commitAll("feat: feature");
  fx.git("checkout", "-q", "main");
  fx.write("notes.txt", "diverged\n");
  fx.commitAll("docs: diverge");
  fx.git("merge", "-q", "--no-ff", "-m", "Merge feature", "feature");
  fx.git("push", "-q", "origin", "main");
  assert.equal(repo.publish().toString(), "0.2.0");
  assert.equal(fx.originRev("0.1.0"), shaOf(fx, "docs: changelog"));
});

test("a release commit tip releases nothing", () => {
  const { repo } = setup();
  repo.publish();
  assert.equal(repo.isUnreleased(), false);
});

test("publish returns the released version and null when nothing is released", () => {
  const { repo } = setup();
  assert.equal(repo.publish().toString(), "0.1.1");
  assert.equal(repo.publish(), null);
});

test("failing tests push no commit and no tag", () => {
  const { fx, repo, runner } = setup();
  fx.merge("f", "patch");
  repo.reconcile();
  const before = fx.originRev("main");
  runner.npmFails = true;
  assert.throws(() => repo.publish(), /npm test failed/);
  assert.equal(fx.originRev("main"), before);
  assert.deepEqual(fx.originTags(), ["0.1.0"]);
  assert.equal(fx.git("tag", "--list", "0.1.1"), "");
  assert.ok(fx.originFile("main", "changelog.d/f.md"));
});

function rejectOnce(fx, runner, push) {
  runner.beforePush = () => {
    runner.beforePush = undefined;
    const other = fx.otherClone();
    push(other);
  };
}

let late = 0;
const pushFragment = (fx, level, body) => (other) => {
  late += 1;
  mkdirSync(join(other, "changelog.d"), { recursive: true });
  writeFileSync(join(other, `changelog.d/late${late}.md`), `---\nlevel: ${level}\n---\n${body}`);
  fx.gitIn(other, "add", "-A");
  fx.gitIn(other, "commit", "-q", "-m", "Merge late");
  fx.gitIn(other, "push", "-q", "origin", "main");
};

test("a rejected push leaves the branch and the tag unchanged", () => {
  const { fx, repo, runner } = setup();
  repo.reconcile();
  runner.beforePush = () => pushFragment(fx, "patch", "### Fixed\n- L.\n")(fx.otherClone());
  assert.throws(() => repo.publish(), /failed 3 times/);
  assert.deepEqual(fx.originTags(), ["0.1.0"]);
  assert.ok(!subjects(fx, "main").includes("Release 0.1.1"));
  assert.equal(fx.git("tag", "--list", "0.1.1"), "");
});

test("a major fragment arriving mid-run is in the retried release", () => {
  const { fx, repo, runner } = setup();
  rejectOnce(fx, runner, pushFragment(fx, "major", MAJOR));
  assert.equal(repo.publish().toString(), "1.0.0");
  assert.deepEqual(fx.originTags(), ["0.1.0", "1.0.0"]);
  assert.equal(runner.created().filter(([tag]) => tag === "1.0.0").length, 1);
});

test("the release fails after three failed pushes with the last error", () => {
  const { fx, repo, runner } = setup();
  let pushes = 0;
  runner.beforePush = () => {
    pushes += 1;
    const other = fx.otherClone();
    fx.gitIn(other, "commit", "-q", "--allow-empty", "-m", `other ${pushes}`);
    fx.gitIn(other, "push", "-q", "origin", "main");
  };
  assert.throws(() => repo.publish(), (error) => error instanceof Shell.Failed && /failed 3 times: .*push/.test(error.message));
  assert.equal(pushes, 3);
});

test("a missing release is repaired before the next release", () => {
  const { fx, repo, runner } = setup();
  repo.publish();
  runner.releases = runner.releases.filter((tag) => tag !== "0.1.1");
  fx.git("pull", "-q", "origin", "main");
  fx.merge("next", "patch");
  assert.equal(repo.publish().toString(), "0.1.2");
  assert.deepEqual(runner.created().map(([tag]) => tag), ["0.1.0", "0.1.1", "0.1.1", "0.1.2"]);
});

test("the release commit holds only the stamped paths", () => {
  const { fx, repo } = setup();
  fx.merge("f", "patch");
  repo.publish();
  const files = fx.gitIn(fx.origin, "show", "--name-only", "--format=", "main").split("\n").filter(Boolean);
  assert.deepEqual(files.sort(), ["CHANGELOG.md", "changelog.d/f.md", "package-lock.json", "package.json"]);
});

test("the push command is atomic", () => {
  const { repo, runner } = setup();
  repo.publish();
  const push = runner.calls.find((call) => call[1] === "push" && call.includes("--atomic"));
  assert.deepEqual(push.slice(2), ["--atomic", "origin", "HEAD:refs/heads/main", "refs/tags/0.1.1"]);
});

test("a tag on another commit stops the release", () => {
  const { fx, repo } = setup();
  fx.git("tag", "0.1.0", "HEAD");
  fx.git("push", "-q", "origin", "0.1.0");
  assert.throws(() => repo.publish(), /tag 0\.1\.0 points at/);
});

test("reconcile repairs every release commit without a tag or release oldest first", () => {
  const { fx, repo, runner } = setup();
  releaseCommit(fx, "0.1.1");
  releaseCommit(fx, "0.1.2");
  repo.reconcile();
  assert.deepEqual(runner.created().map(([tag]) => tag), ["0.1.1", "0.1.2"]);
  assert.deepEqual(fx.originTags(), ["0.1.1", "0.1.2"]);
});

test("reconcile fails closed on a gh error", () => {
  const { fx, repo, runner } = setup();
  releaseCommit(fx, "0.1.1");
  runner.listFails = true;
  assert.throws(() => repo.reconcile(), Shell.Failed);
  assert.deepEqual(fx.originTags(), []);
});

test("the bootstrap does nothing once a release commit exists", () => {
  const { repo, runner } = setup();
  repo.publish();
  runner.releases = [];
  runner.calls.length = 0;
  repo.reconcile();
  assert.deepEqual(runner.created().map(([tag]) => tag), ["0.1.1"]);
});

test("the bootstrap repairs a missing GitHub Release on an existing tag", () => {
  const { fx, repo, runner } = setup();
  fx.git("tag", "0.1.0", shaOf(fx, "docs: changelog"));
  fx.git("push", "-q", "origin", "0.1.0");
  repo.reconcile();
  assert.deepEqual(runner.created().map(([tag]) => tag), ["0.1.0"]);
});

test("a release with no changelog section is refused", () => {
  const { fx, repo } = setup();
  releaseCommit(fx, "0.2.0", false);
  assert.throws(() => repo.reconcile(), /no section for 0\.2\.0/);
});

test("latest version is the max of package.json and the tags", () => {
  const { fx, repo } = setup();
  fx.git("tag", "0.0.9");
  assert.equal(repo.latestVersion().toString(), "0.1.0");
  fx.git("tag", "0.10.0");
  assert.equal(repo.latestVersion().toString(), "0.10.0");
});

test("the checks run without GH_TOKEN or GITHUB_TOKEN", () => {
  const { repo, runner } = setup();
  const saved = { GH_TOKEN: process.env.GH_TOKEN, GITHUB_TOKEN: process.env.GITHUB_TOKEN };
  Object.assign(process.env, { GH_TOKEN: "secret", GITHUB_TOKEN: "secret" });
  try {
    repo.publish();
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
  const [check] = runner.checks;
  assert.deepEqual(check.command, ["npm", "test"]);
  assert.ok(check.env.PATH);
  assert.equal(check.env.GH_TOKEN, undefined);
  assert.equal(check.env.GITHUB_TOKEN, undefined);
});
