/** A semantic version that knows how to bump itself. */
export class Version {
  static PATTERN = /^(\d+)\.(\d+)\.(\d+)$/;

  #parts;

  /** @type {(major: number, minor: number, patch: number) => void} */
  constructor(major, minor, patch) {
    this.#parts = [major, minor, patch];
  }

  /** @type {(text: unknown) => Version} */
  static parse(text) {
    const match = Version.PATTERN.exec(String(text));
    if (!match) throw new RangeError(`not a version: ${JSON.stringify(text)}`);
    return new Version(...match.slice(1).map(Number));
  }

  /** @type {(versions: Version[]) => Version | undefined} */
  static max(versions) {
    return versions.reduce((top, version) => (top === undefined || version.compare(top) > 0 ? version : top), undefined);
  }

  /** @type {(level: import("./level.js").Level) => Version} */
  bump(level) {
    const [major, minor, patch] = this.#parts;
    switch (level.toString()) {
      case "major":
        return new Version(major + 1, 0, 0);
      case "minor":
        return new Version(major, minor + 1, 0);
      default:
        return new Version(major, minor, patch + 1);
    }
  }

  /** @type {(other: Version) => number} */
  compare(other) {
    const index = this.#parts.findIndex((part, position) => part !== other.#parts[position]);
    return index === -1 ? 0 : this.#parts[index] - other.#parts[index];
  }

  /** @type {() => string} */
  toString() {
    return this.#parts.join(".");
  }
}
