import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Fragment } from "./fragment.js";
import { Release } from "./release.js";
import { Shell } from "./shell.js";
import { CHANGELOG_PATH, CHECKS, LOCK_PATH, PATHS, VERSION_PATH, changelogText, versionIn, versionSource } from "./stamp.js";
import { Version } from "./version.js";

const TAGS = "[0-9]*.[0-9]*.[0-9]*";
const RELEASE_SUBJECT = /^Release (\d+\.\d+\.\d+)$/;
const FRAGMENTS = "changelog.d";

/** The checkout the run works in. Owns every git, gh and npm call. */
export class Repository {
  static ATTEMPTS = 3;

  #root;
  #branch;
  #runner;
  #clock;
  #lastError = "";

  /** @type {(options?: { root?: string, branch?: string, runner?: import("./shell.js").Runner, clock?: () => Date }) => void} */
  constructor({ root = process.cwd(), branch = "main", runner = new Shell(root), clock = () => new Date() } = {}) {
    this.#root = root;
    this.#branch = branch;
    this.#runner = runner;
    this.#clock = clock;
  }

  /** @type {() => boolean} */
  isUnreleased() {
    const last = this.#releaseCommits().at(-1);
    return last ? Number(this.#git("rev-list", "--count", `${last[0]}..HEAD`)) > 0 : true;
  }

  /** @type {() => Version} */
  latestVersion() {
    const tagged = this.#git("tag", "--list", TAGS).split("\n").map((line) => line.trim());
    const current = versionIn(readFileSync(join(this.#root, VERSION_PATH), "utf8"));
    return Version.max([current, ...tagged].flatMap((text) => this.#parse(text)));
  }

  /** @type {() => Fragment[]} */
  fragments() {
    return this.#fragmentPaths().map((path) => Fragment.read(join(this.#root, path)));
  }

  /** The released version, or null when nothing needed a release. @type {() => Version | null} */
  publish() {
    for (let attempt = 0; attempt < Repository.ATTEMPTS; attempt += 1) {
      this.#refresh();
      this.reconcile();
      if (!this.isUnreleased()) return null;
      const version = this.#attempt();
      if (version) return this.#released(version);
    }
    throw new Shell.Failed(`the release push failed ${Repository.ATTEMPTS} times: ${this.#lastError}`);
  }

  /** @type {() => void} */
  reconcile() {
    const commits = this.#releaseCommits();
    const released = this.#published();
    const newest = commits.findLastIndex(([, version]) => released.includes(version));
    commits.slice(newest + 1).forEach(([sha, version]) => this.#repair(sha, version));
    this.#bootstrap();
  }

  // Oldest first: [sha, version] of every release commit on the branch.
  #releaseCommits() {
    return this.#git("log", "--reverse", "--format=%H%x09%s")
      .split("\n")
      .flatMap((line) => {
        const [sha, subject] = line.split("\t");
        const match = RELEASE_SUBJECT.exec(subject ?? "");
        return match ? [[sha, match[1]]] : [];
      });
  }

  #git(...args) {
    return this.#runner.call(["git", ...args]);
  }

  #parse(text) {
    try {
      return [Version.parse(text)];
    } catch (error) {
      if (error instanceof RangeError) return [];
      throw error;
    }
  }

  #fragmentPaths() {
    const listed = this.#git("ls-files", FRAGMENTS).split("\n").filter((path) => path.endsWith(".md"));
    const paths = listed.filter((path) => path !== `${FRAGMENTS}/README.md`);
    const added = new Map(paths.map((path) => [path, this.#addedAt(path)]));
    return paths.sort((a, b) => added.get(a) - added.get(b) || (a < b ? -1 : a > b ? 1 : 0));
  }

  #addedAt(path) {
    const lines = this.#git("log", "--diff-filter=A", "--format=%ct", "--", path).split("\n").filter(Boolean);
    return Number(lines.at(-1) ?? 0);
  }

  #refresh() {
    this.#git("fetch", "origin", this.#branch, "--tags");
    this.#git("reset", "--hard", `origin/${this.#branch}`);
  }

  #published() {
    const output = this.#runner.call(["gh", "release", "list", "--limit", "200", "--json", "tagName", "--jq", ".[].tagName"]);
    return output.split("\n").map((line) => line.trim());
  }

  #bootstrap() {
    if (this.#releaseCommits().length > 0) return;
    const version = versionIn(readFileSync(join(this.#root, VERSION_PATH), "utf8"));
    if (this.#published().includes(version)) return;
    this.#repair(this.#introducedAt(version), version);
  }

  // The oldest commit that holds both the version in package.json and its heading in the changelog.
  #introducedAt(version) {
    const escaped = version.replaceAll(".", "\\.");
    const pinned = this.#git("log", "-n", "1", "--format=%H", "-G", `"version": "${escaped}"`, "--", VERSION_PATH).trim();
    const headed = this.#git("log", "-n", "1", "--format=%H", "-G", `^## ${escaped} `, "--", CHANGELOG_PATH).trim();
    if (!pinned || !headed) throw new Shell.Failed(`no commit introduces ${version}`);
    return this.#isAncestor(pinned, headed) ? headed : pinned;
  }

  #isAncestor(older, newer) {
    try {
      this.#git("merge-base", "--is-ancestor", older, newer);
      return true;
    } catch (error) {
      if (error instanceof Shell.Failed) return false;
      throw error;
    }
  }

  #repair(sha, version) {
    const remote = this.#git("ls-remote", "--tags", "origin", `refs/tags/${version}`).split(/\s+/)[0];
    if (remote && remote !== sha) throw new Shell.Failed(`tag ${version} points at ${remote}, not ${sha}`);
    if (!remote) {
      this.#git("update-ref", `refs/tags/${version}`, sha);
      this.#git("push", "origin", `refs/tags/${version}`);
    }
    this.#createRelease(version, sha);
  }

  #createRelease(tag, sha) {
    const notes = this.#section(this.#git("show", `${sha}:${CHANGELOG_PATH}`), tag);
    if (notes === "") throw new Shell.Failed(`the changelog at ${sha} has no section for ${tag}`);
    this.#runner.call(["gh", "release", "create", tag, "--verify-tag", "--title", tag, "--notes", notes]);
  }

  #section(changelog, version) {
    const escaped = version.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(`^## ${escaped} - [\\s\\S]*?(?=^## |(?![\\s\\S]))`, "m");
    return (pattern.exec(changelog)?.[0] ?? "").trim();
  }

  #attempt() {
    try {
      const release = Release.plan({ latest: this.latestVersion(), fragments: this.fragments(), date: this.#clock() });
      this.#commit(release);
      return this.#pushed(release.version) ? release.version : this.#rollback();
    } catch (error) {
      this.#rollback();
      throw error;
    }
  }

  #commit(release) {
    const tag = release.version.toString();
    if (this.#git("tag", "--list", tag).trim() !== "") throw new Shell.Failed(`tag ${tag} already exists`);
    if (release.consumed().length > 0) this.#git("rm", "-q", "--", ...release.consumed());
    [VERSION_PATH, LOCK_PATH].forEach((path) => this.#write(path, (source) => versionSource(source, release.version)));
    this.#write(CHANGELOG_PATH, (text) => changelogText(text, release));
    const env = { ...process.env };
    delete env.GH_TOKEN;
    delete env.GITHUB_TOKEN;
    CHECKS.forEach((command) => this.#runner.call(command, { env }));
    this.#git("add", ...PATHS);
    this.#git("commit", "-q", "-m", `Release ${tag}`, "-m", "[skip ci]");
    this.#verifyCommit();
  }

  #write(path, change) {
    const full = join(this.#root, path);
    writeFileSync(full, change(readFileSync(full, "utf8")));
  }

  #verifyCommit() {
    const changed = this.#git("diff-tree", "--no-commit-id", "--name-only", "-r", "HEAD").split("\n").filter(Boolean);
    const stray = changed.filter((path) => !PATHS.includes(path) && !path.startsWith(`${FRAGMENTS}/`));
    if (stray.length > 0) throw new Shell.Failed(`the release commit would hold ${stray.join(", ")}`);
  }

  #pushed(version) {
    try {
      this.#git("update-ref", `refs/tags/${version}`, "HEAD");
      this.#git("push", "--atomic", "origin", `HEAD:refs/heads/${this.#branch}`, `refs/tags/${version}`);
      return true;
    } catch (error) {
      if (!(error instanceof Shell.Failed)) throw error;
      this.#lastError = error.message;
      return false;
    }
  }

  #rollback() {
    const tags = this.#git("tag", "--list", TAGS).split("\n").map((line) => line.trim()).filter(Boolean);
    const remote = this.#git("ls-remote", "--tags", "origin").split("\n").map((line) => line.split("\t")[1]);
    tags.filter((tag) => !remote.includes(`refs/tags/${tag}`)).forEach((tag) => this.#git("tag", "-d", tag));
    this.#git("reset", "--hard", `origin/${this.#branch}`);
    return null;
  }

  #released(version) {
    this.#createRelease(version.toString(), this.#git("rev-parse", "HEAD").trim());
    return version;
  }
}
