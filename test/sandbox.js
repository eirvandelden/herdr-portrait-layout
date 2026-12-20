// The sandbox example of plan portrait-folder-bar, shared by the folder-bar tests: folders Work (rule ~/work)
// and Home (rule ~/home); spaces api, web (in ~/work), nas (in ~/home) and scratch (in /tmp), in that herdr
// order; and a fake host that records what a mod asks of herdr.
import { h } from "./fake-home.mjs";

export const FILE_TEXT = (data) => `${JSON.stringify(data)}\n`;

/** @type {(name: string, folder: string, extra?: object) => object} */
export function space(name, folder, extra = {}) {
  return { id: extra.id ?? name, name, active: false, folder, tabs: [{ id: `tab-${name}`, index: 1 }], ...extra };
}

/** @type {() => object} */
export function folderData() {
  return {
    list: [
      { id: "fw", name: "Work", color: null, icon: "", path: "~/work", match: "~/work", folded: false },
      { id: "fh", name: "Home", color: null, icon: "", path: "~/home", match: "~/home", folded: false },
    ],
    of: {},
    at: 10,
  };
}

/** @type {() => { spaces: object[], agents: object[], panes: object[], machines: object[] }} */
export function snapshot() {
  return {
    spaces: [
      space("api", h("@MAC/work/api")),
      space("web", h("@MAC/work/web")),
      space("nas", h("@MAC/home/nas")),
      space("scratch", "/tmp"),
    ],
    agents: [],
    panes: [],
    machines: [{ name: null, layout: "ready" }],
  };
}

/** @type {(space: string, status: string, extra?: object) => object} */
export function agent(spaceId, status, extra = {}) {
  return { address: extra.address ?? `${spaceId}-agent`, space: spaceId, status, focused: false, ...extra };
}

/** A fake storage that counts its writes. */
export function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    writes: 0,
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem(key, value) { this.writes += 1; map.set(key, value); return true; },
  };
}

/**
 * A fake host. `files` maps a machine ("" for this computer) to the text of its shared folders file.
 * `exec` records every call and answers a `cat` with that text; a write call stores its text.
 */
export function fakeHost(files = {}, { now = 1000 } = {}) {
  const store = new Map();
  const host = {
    files,
    clock: now,
    calls: [],
    runs: [],
    sets: [],
    store,
    now: () => host.clock,
    shared: (key) => (store.has(key) ? store.get(key) : null),
    setShared(key, value) { host.sets.push([key, value]); store.set(key, value); },
    run: (command, args) => { host.runs.push([command, args]); },
    async exec(command, args, options = {}) {
      host.calls.push([command, args, options]);
      const machine = options.on ?? "";
      if (args[1]?.includes("cat ")) {
        if (!(machine in files)) return { stdout: "", stderr: "", code: 1 };
        if (files[machine] instanceof Error) throw files[machine];
        return { stdout: files[machine], stderr: "", code: 0 };
      }
      files[machine] = args[args.length - 1];
      return { stdout: "", stderr: "", code: 0 };
    },
  };
  return host;
}
