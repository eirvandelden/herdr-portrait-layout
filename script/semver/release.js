import { Level } from "./level.js";

/** The next version and its notes. Pure: no git, no clock. */
export class Release {
  static ORDER = ["Added", "Changed", "Fixed"];

  #version;
  #fragments;
  #date;

  /** @type {(version: import("./version.js").Version, fragments: import("./fragment.js").Fragment[], date: Date) => void} */
  constructor(version, fragments, date) {
    this.#version = version;
    this.#fragments = fragments;
    this.#date = date;
  }

  /** @type {(args: { latest: import("./version.js").Version, fragments: import("./fragment.js").Fragment[], date: Date }) => Release} */
  static plan({ latest, fragments, date }) {
    const level = Level.max(fragments.map((fragment) => fragment.level)) ?? Level.parse("patch");
    return new Release(latest.bump(level), fragments, date);
  }

  /** @type {import("./version.js").Version} */
  get version() {
    return this.#version;
  }

  /** @type {() => string} */
  notes() {
    const heading = `## ${this.#version} - ${this.#date.toISOString().slice(0, 10)}`;
    return [heading, ...this.#bulleted(), this.#upgrading()].filter(Boolean).join("\n\n") + "\n";
  }

  /** @type {() => string[]} */
  consumed() {
    return this.#fragments.map((fragment) => fragment.path);
  }

  #bulleted() {
    return Release.ORDER.flatMap((heading) => {
      const texts = this.#fragments.flatMap((fragment) => fragment.sections.get(heading) ?? []);
      return texts.length > 0 ? [`### ${heading}\n${texts.join("\n")}`] : [];
    });
  }

  #upgrading() {
    const steps = this.#fragments.flatMap((fragment) => fragment.upgradingSteps);
    if (steps.length === 0) return undefined;
    return `### Upgrading\n${steps.map((step, index) => `${index + 1}. ${step}`).join("\n")}`;
  }
}
