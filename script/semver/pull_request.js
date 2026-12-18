import { Fragment } from "./fragment.js";
import { Shell } from "./shell.js";

const FRAGMENTS = "changelog.d";

/** What a pull request declares: the verdict on its fragments. */
export class Verdict {
  #failures;

  /** @type {(failures: string[]) => void} */
  constructor(failures) {
    this.#failures = failures;
  }

  /** @type {boolean} */
  get passed() {
    return this.#failures.length === 0;
  }

  /** @type {string[]} */
  get lines() {
    return this.passed ? ["fragments ok"] : this.#failures;
  }
}

/** The fragments a pull request adds. */
export class PullRequest {
  #base;
  #head;
  #root;
  #runner;

  /** @type {(options: { base: string, head: string, root?: string, runner?: import("./shell.js").Runner }) => void} */
  constructor({ base, head, root = process.cwd(), runner = new Shell(root) }) {
    this.#base = base;
    this.#head = head;
    this.#root = root;
    this.#runner = runner;
  }

  /** @type {() => Verdict} */
  verdict() {
    const added = this.#changed("A");
    const problems = [...this.#foreignChanges(), ...this.#consumed(added)];
    if (problems.length > 0) return new Verdict(problems);
    try {
      added.forEach((path) => Fragment.read(`${this.#root}/${path}`));
      return new Verdict([]);
    } catch (error) {
      if (error instanceof Fragment.Invalid) return new Verdict([error.message]);
      throw error;
    }
  }

  #foreignChanges() {
    return this.#changed("MDR").map((path) => `${path}: a pull request may add a fragment, never edit or delete one`);
  }

  // A stacked branch that replays its released base would bring back a consumed fragment.
  #consumed(added) {
    return added
      .filter((path) => this.#git("log", "-n", "1", "--format=%H", this.#base, "--", path).trim() !== "")
      .map((path) => `${path}: a release already consumed this fragment; rename the fragment, or rebase a replayed base with git rebase --onto`);
  }

  #changed(filter) {
    const names = this.#git("diff", "--name-only", `--diff-filter=${filter}`, `${this.#base}...${this.#head}`, "--", FRAGMENTS);
    return names.split("\n").filter((path) => path.endsWith(".md") && path !== `${FRAGMENTS}/README.md`);
  }

  #git(...args) {
    return this.#runner.call(["git", ...args]);
  }
}
