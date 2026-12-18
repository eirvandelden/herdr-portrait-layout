import { spawnSync } from "node:child_process";

/**
 * @typedef {{ call(command: string[], options?: { env?: Record<string, string> }): string }} Runner
 */

/** Runs a command in a directory and returns its output; throws when it fails. */
export class Shell {
  static Failed = class Failed extends Error {};

  #root;

  /** @type {(root?: string) => void} */
  constructor(root = process.cwd()) {
    this.#root = root;
  }

  /** @type {(command: string[], options?: { env?: Record<string, string> }) => string} */
  call(command, { env } = {}) {
    const [program, ...args] = command;
    const result = spawnSync(program, args, {
      cwd: this.#root,
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
      env: env ?? process.env,
    });
    const output = `${result.stdout ?? ""}${result.stderr ?? ""}`;
    if (result.error || result.status !== 0) {
      throw new Shell.Failed(`${command.join(" ")} failed: ${result.error?.message ?? output}`);
    }
    return result.stdout;
  }
}
