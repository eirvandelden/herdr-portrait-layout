// Each machine's shared folders, in the format of the space-folders mod: { list, of, at } per machine, in
// ~/.config/herdr-space-folders.json on that machine and in the app-wide shared value "space-folders" (key ""
// is this computer). Reads refresh the shared value; a fold, a drag or a reorder writes both.
import { parsed, placed, reordered, toggled } from "./folder-rules.mjs";

const SHARED = "space-folders";
const READ = 'cat "$HOME/.config/herdr-space-folders.json" 2>/dev/null';
const WRITE = 'F="$HOME/.config/herdr-space-folders.json"; mkdir -p "$HOME/.config" && printf "%s\\n" "$1" > "$F.tmp.$$" && mv "$F.tmp.$$" "$F"';
const NONE = { list: [], of: {}, at: 0 };
const key = (machine) => machine ?? "";

/**
 * @type {(host: Pick<import("./bar.mjs").Host, "exec" | "shared" | "setShared" | "now">) => {
 *   of: (machine: string|null) => import("./bar.mjs").FolderData,
 *   refresh: (machines: (string|null)[]) => Promise<boolean>,
 *   toggle: (machine: string|null, folderId: string) => void,
 *   reorder: (machine: string|null, from: string, to: string) => void,
 *   place: (space: object, folderId: string|null, panes: object[]) => void,
 * }}
 */
export function createSharedFolders({ exec, shared, setShared, now = Date.now }) {
  // The machines whose file was read in this session: parsed, or missing and so empty. A broken file or a
  // failed read is not on the list, and nothing is written for such a machine.
  const read = new Set();
  const all = () => shared(SHARED) ?? {};
  const of = (machine) => all()[key(machine)] ?? NONE;

  async function load(machine) {
    const result = await exec("sh", ["-c", READ], { on: machine }).catch(() => null);
    if (!result) return null;
    if (!result.stdout.trim()) return NONE;
    return parsed(result.stdout);
  }

  async function refresh(machines) {
    let newer = false;
    for (const machine of machines) {
      const data = await load(machine);
      if (!data) continue;
      read.add(key(machine));
      const current = all()[key(machine)];
      if (data !== NONE && (!current || data.at > current.at)) {
        setShared(SHARED, { ...all(), [key(machine)]: data });
        newer = true;
      }
    }
    return newer;
  }

  // No await between reading the base and the shared set, so two edits in one tick cannot lose one.
  function save(machine, edit) {
    if (!read.has(key(machine))) return;
    const base = of(machine);
    const data = edit(base);
    if (data === base) return;
    const next = { list: data.list, of: data.of, at: Math.max(now(), base.at + 1) };
    setShared(SHARED, { ...all(), [key(machine)]: next });
    exec("sh", ["-c", WRITE, "sh", JSON.stringify(next)], { on: machine }).catch(() => null);
  }

  return {
    of,
    refresh,
    toggle: (machine, folderId) => save(machine, (base) => toggled(base, folderId)),
    reorder: (machine, from, to) => save(machine, (base) => reordered(base, from, to)),
    place: (space, folderId, panes) => save(space.machine ?? null, (base) => placed(base, space, folderId, panes)),
  };
}
