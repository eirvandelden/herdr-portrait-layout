// Fixtures for the release tool's tests: a temp bare origin with a work clone, and a runner that fakes gh and npm.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { Shell } from "../script/semver/shell.js";

// A git hook (pre-push) hands its children GIT_DIR and friends; a fixture must never see them.
for (const key of Object.keys(process.env)) if (key.startsWith("GIT_")) delete process.env[key];

// Etienne's global git config (hooks path, signing, templates, default branch) never reaches a test.
Object.assign(process.env, {
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_AUTHOR_NAME: "Test",
  GIT_AUTHOR_EMAIL: "test@example.com",
  GIT_COMMITTER_NAME: "Test",
  GIT_COMMITTER_EMAIL: "test@example.com",
});

/** @type {string} */
export const PACKAGE = `${JSON.stringify({ name: "fixture", version: "0.1.0", private: true }, null, 2)}\n`;
/** @type {string} */
export const LOCK = `${JSON.stringify(
  { name: "fixture", version: "0.1.0", lockfileVersion: 3, packages: { "": { name: "fixture", version: "0.1.0" } } },
  null,
  2,
)}\n`;
/** @type {string} */
export const CHANGELOG = `# Changelog

Preamble.

## 0.1.0 - 2026-12-18

### Added

- The first thing.

### Notes

- A note.
`;

/** A temp bare origin and a work clone with the files a release stamps, at 0.1.0. */
export class GitFixture {
  /** @type {string} */
  root;
  /** @type {string} */
  origin;
  /** @type {string} */
  work;
  /** @type {number} */
  clones = 0;

  /** @type {(options?: { order?: string[] }) => void} */
  constructor({ order = ["package", "changelog", "other"] } = {}) {
    this.root = realpathSync(mkdtempSync(join(tmpdir(), "semver-")));
    if (!this.root.startsWith(realpathSync(tmpdir()))) throw new Error(`fixture root ${this.root} is not temporary`);
    this.origin = join(this.root, "origin.git");
    this.work = join(this.root, "work");
    this.#git(this.root, "init", "--bare", "--initial-branch=main", this.origin);
    this.#git(this.root, "clone", "-q", this.origin, this.work);
    this.#git(this.work, "checkout", "-q", "-b", "main");
    order.forEach((step) => this.#seed(step));
    this.git("push", "-q", "-u", "origin", "main");
  }

  /** @type {(...args: string[]) => string} */
  git(...args) {
    return this.#git(this.work, ...args);
  }

  /** @type {(path: string, text: string) => void} */
  write(path, text) {
    const full = join(this.work, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, text);
  }

  /** @type {(path: string) => string} */
  read(path) {
    return readFileSync(join(this.work, path), "utf8");
  }

  /** @type {(message: string) => string} */
  commitAll(message) {
    this.git("add", "-A");
    this.git("commit", "-q", "-m", message);
    return this.head();
  }

  /** @type {() => string} */
  head() {
    return this.git("rev-parse", "HEAD").trim();
  }

  /** Adds a fragment and pushes it, as a merged pull request does. @type {(name: string, level: string, body?: string) => string} */
  merge(name, level, body = "### Fixed\n- Something.\n") {
    this.write(`changelog.d/${name}.md`, `---\nlevel: ${level}\n---\n\n${body}`);
    const sha = this.commitAll(`Merge ${name}`);
    this.git("push", "-q", "origin", "main");
    return sha;
  }

  /** The tags on the bare origin. @type {() => string[]} */
  originTags() {
    return this.#git(this.origin, "tag", "--list").split("\n").filter(Boolean);
  }

  /** The file at a ref on the bare origin. @type {(ref: string, path: string) => string} */
  originFile(ref, path) {
    return this.#git(this.origin, "show", `${ref}:${path}`);
  }

  /** @type {(ref: string) => string} */
  originRev(ref) {
    return this.#git(this.origin, "rev-parse", ref).trim();
  }

  /** A second clone, to push as another contributor. @type {() => string} */
  otherClone() {
    this.clones += 1;
    const path = join(this.root, `other${this.clones}`);
    this.#git(this.root, "clone", "-q", this.origin, path);
    return path;
  }

  /** @type {(cwd: string, ...args: string[]) => string} */
  gitIn(cwd, ...args) {
    return this.#git(cwd, ...args);
  }

  /** @type {() => void} */
  cleanup() {
    rmSync(this.root, { recursive: true, force: true });
  }

  #seed(step) {
    if (step === "package") {
      this.write("package.json", PACKAGE);
      this.write("package-lock.json", LOCK);
      this.commitAll("chore: package");
    } else if (step === "changelog") {
      this.write("CHANGELOG.md", CHANGELOG);
      this.write("changelog.d/README.md", "# Fragments\n");
      this.commitAll("docs: changelog");
    } else {
      this.write("notes.txt", "more\n");
      this.commitAll("docs: more");
    }
  }

  #git(cwd, ...args) {
    const result = spawnSync("git", args, { cwd, encoding: "utf8" });
    if (result.status !== 0) throw new Error(`git ${args.join(" ")} failed: ${result.stdout}${result.stderr}`);
    return result.stdout;
  }
}

/** Fakes gh and npm; runs real git. Records every call. */
export class FakeRunner {
  /** @type {string[][]} */
  calls = [];
  /** @type {{ command: string[], env?: Record<string, string> }[]} */
  checks = [];
  /** @type {string[]} */
  releases = [];
  /** @type {boolean} */
  npmFails = false;
  /** @type {boolean} */
  listFails = false;
  /** @type {(() => void) | undefined} */
  beforePush;
  #shell;

  /** @type {(root: string) => void} */
  constructor(root) {
    this.#shell = new Shell(root);
  }

  /** @type {(command: string[], options?: { env?: Record<string, string> }) => string} */
  call(command, options = {}) {
    this.calls.push(command);
    if (command[0] === "gh") return this.#gh(command);
    if (command[0] === "npm") return this.#npm(command, options);
    if (command[1] === "push" && command.includes("--atomic")) this.beforePush?.();
    return this.#shell.call(command, options);
  }

  /** The gh release create calls, as [tag, notes]. @type {() => string[][]} */
  created() {
    return this.calls.filter((call) => call[0] === "gh" && call[2] === "create").map((call) => [call[3], call.at(-1)]);
  }

  #gh(command) {
    if (command[2] === "list") {
      if (this.listFails) throw new Shell.Failed("gh release list failed: boom");
      return this.releases.map((tag) => `${tag}\n`).join("");
    }
    this.releases.push(command[3]);
    return "";
  }

  #npm(command, options) {
    this.checks.push({ command, env: options.env });
    if (this.npmFails) throw new Shell.Failed("npm test failed: red");
    return "";
  }
}
