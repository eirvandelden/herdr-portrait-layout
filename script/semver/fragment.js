import { readFileSync } from "node:fs";
import { Level } from "./level.js";

/** One pull request's changelog entry. Validates itself on read. */
export class Fragment {
  static Invalid = class Invalid extends Error {};
  static SECTIONS = ["Added", "Changed", "Fixed", "Upgrading"];

  #path;
  #level;
  #sections;

  /** @type {(path: string, level: Level, sections: Map<string, string>) => void} */
  constructor(path, level, sections) {
    this.#path = path;
    this.#level = level;
    this.#sections = sections;
  }

  /** @type {(path: string) => Fragment} */
  static read(path) {
    const [front, body] = Fragment.#split(readFileSync(path, "utf8"), path);
    const level = Fragment.#levelOf(front, path);
    const fragment = new Fragment(path, level, Fragment.#sectionsOf(body, path));
    fragment.validate();
    return fragment;
  }

  static #split(text, path) {
    const match = /^---\n(?:([\s\S]*?)\n)?---\n?([\s\S]*)$/.exec(text);
    if (!match) throw new Fragment.Invalid(`${path}: no front matter`);
    return [Fragment.#frontOf(match[1] ?? "", path), match[2]];
  }

  static #frontOf(text, path) {
    const front = new Map();
    for (const line of text.split("\n").filter((entry) => entry.trim() !== "")) {
      const pair = /^([A-Za-z_]+): *(?:"([^"]*)"|'([^']*)'|([^\s#"'][^\s#]*))$/.exec(line);
      if (!pair) throw new Fragment.Invalid(`${path}: front matter line is not key: value: ${line}`);
      if (pair[1] !== "level") throw new Fragment.Invalid(`${path}: unknown front matter key ${pair[1]}`);
      front.set(pair[1], pair[2] ?? pair[3] ?? pair[4]);
    }
    return front;
  }

  static #levelOf(front, path) {
    if (!front.has("level")) throw new Fragment.Invalid(`${path}: no level`);
    try {
      return Level.parse(front.get("level"));
    } catch (error) {
      if (error instanceof Level.Invalid) throw new Fragment.Invalid(`${path}: ${error.message}`);
      throw error;
    }
  }

  static #sectionsOf(body, path) {
    const [stray, ...rest] = body.split(/^### (.+)$/m);
    if (stray.trim() !== "") throw new Fragment.Invalid(`${path}: text before the first ### heading`);
    const pairs = [];
    for (let index = 0; index < rest.length; index += 2) pairs.push([rest[index].trim(), rest[index + 1].trim()]);
    Fragment.#checkHeadings(pairs.map(([heading]) => heading), path);
    // A ## line would end the version's section in CHANGELOG.md and cut its release notes short.
    const nested = pairs.find(([, text]) => /^#{1,2} /m.test(text));
    if (nested) throw new Fragment.Invalid(`${path}: section ${nested[0]} holds a heading above ###`);
    return new Map(pairs);
  }

  static #checkHeadings(headings, path) {
    if (headings.length === 0) throw new Fragment.Invalid(`${path}: a fragment needs at least one section`);
    const repeated = headings.find((heading, index) => headings.indexOf(heading) !== index);
    if (repeated) throw new Fragment.Invalid(`${path}: section ${repeated} appears twice`);
    const unknown = headings.find((heading) => !Fragment.SECTIONS.includes(heading));
    if (unknown) throw new Fragment.Invalid(`${path}: unknown section ${unknown}`);
  }

  /** @type {Level} */
  get level() {
    return this.#level;
  }

  /** @type {Map<string, string>} */
  get sections() {
    return this.#sections;
  }

  /** @type {string} */
  get path() {
    return this.#path;
  }

  /** Each numbered step of the ### Upgrading section, with its indented continuation lines. @type {string[]} */
  get upgradingSteps() {
    const lines = (this.#sections.get("Upgrading") ?? "").split("\n").filter((line) => line.trim() !== "");
    return this.#groups(lines).map((group) => this.#stepFrom(group));
  }

  /** @type {() => void} */
  validate() {
    if (this.#level.isMajor()) {
      if (this.upgradingSteps.length === 0) {
        throw new Fragment.Invalid(`${this.#path}: a major fragment needs numbered ### Upgrading steps`);
      }
    } else if (this.#sections.has("Upgrading")) {
      throw new Fragment.Invalid(`${this.#path}: ### Upgrading belongs to a major fragment`);
    }
  }

  #groups(lines) {
    const groups = [];
    for (const line of lines) {
      if (/^\d+\. /.test(line) || groups.length === 0) groups.push([line]);
      else groups[groups.length - 1].push(line);
    }
    return groups;
  }

  #stepFrom([head, ...continuation]) {
    if (!/^\d+\. \S/.test(head) || !continuation.every((line) => /^ {2,}\S/.test(line))) {
      throw new Fragment.Invalid(
        `${this.#path}: ### Upgrading holds a line that is not a numbered step or its indented continuation`,
      );
    }
    return [head.replace(/^\d+\. /, ""), ...continuation].join("\n");
  }
}
