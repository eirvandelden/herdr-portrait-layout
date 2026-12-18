/** One of patch, minor or major. Ranked, so max works. */
export class Level {
  static NAMES = ["patch", "minor", "major"];
  static Invalid = class Invalid extends Error {};

  #name;

  /** @type {(name: string) => void} */
  constructor(name) {
    this.#name = name;
  }

  /** @type {(name: unknown) => Level} */
  static parse(name) {
    const text = String(name);
    if (!Level.NAMES.includes(text)) throw new Level.Invalid(`unknown level ${JSON.stringify(name)}`);
    return new Level(text);
  }

  /** @type {(levels: Level[]) => Level | undefined} */
  static max(levels) {
    return levels.reduce((top, level) => (top === undefined || level.compare(top) > 0 ? level : top), undefined);
  }

  /** @type {(other: Level) => number} */
  compare(other) {
    return this.#rank() - other.#rank();
  }

  /** @type {() => boolean} */
  isMajor() {
    return this.#name === "major";
  }

  /** @type {() => string} */
  toString() {
    return this.#name;
  }

  #rank() {
    return Level.NAMES.indexOf(this.#name);
  }
}
