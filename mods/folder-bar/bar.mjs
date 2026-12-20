// The bar's model: what it shows (the arrangement of one snapshot) and what Etienne's actions change: folding,
// dragging, refreshing the shared folders, filing a new space. Rendering writes nothing; only `toggle`, `drop`,
// `refresh` and `adopt` reach a writer.
import { createLayout } from "./layout.mjs";
import { createSharedFolders } from "./shared-folders.mjs";
import { createSpaceFolds } from "./space-folds.mjs";

/**
 * @typedef {{ spaces: object[], agents: object[], panes: object[], machines: object[] }} Snapshot
 * @type {(deps: { host: { run: Function, exec: Function, shared: Function, setShared: Function, now?: () => number }, storage: object, folders?: object, folds?: object, layout?: object }) => object}
 */
export function createBar({ host, storage, folders = createSharedFolders(host), folds = createSpaceFolds(storage), layout = createLayout() }) {
  let last = null; // the arrangement and spaces of the last view: what a drop is aimed at

  const machineOf = (space) => space.machine ?? null;
  const sameMachine = (a, b) => machineOf(a) === machineOf(b);

  function view(snapshot, frozen) {
    const arrangement = layout.arrange({ ...snapshot, folders: folders.of, spaceFolded: folds.has, frozen });
    last = { arrangement, spaces: snapshot.spaces };
    return arrangement;
  }

  // A fold button or a strip click. A cell that focus holds open just stops being held open.
  function toggle(key) {
    if (layout.forget(key)) return;
    const item = last?.arrangement.items.get(key);
    if (!item) return;
    if (item.columns && item.folder) folders.toggle(item.machine, item.folder.id);
    else folds.toggle(item.space.id);
  }

  function dropSpace(dragged, target, panes) {
    const group = (item) => last.arrangement.items.get(item.groupKey ?? item.key);
    const from = dragged.space;
    if (target.columns) {
      if (target.folder && target.machine === machineOf(from)) folders.place(from, target.folder.id, panes);
      return;
    }
    const to = target.space;
    if (!sameMachine(from, to) || from.id === to.id) return;
    const here = group(dragged), there = group(target);
    const folder = there.folder ? there.folder.id : null;
    if (folder && here.key !== there.key) folders.place(from, folder, panes);
    else if (!folder && here.folder) folders.place(from, null, panes);
    else if (here.key === there.key || (!here.folder && !there.folder)) {
      const index = last.spaces.findIndex((space) => space.id === to.id);
      host.run("space.move", { id: from.id, index: index + 1 });
    }
  }

  // `dragged` and `target` are cell keys: a space, a folder band or a folder strip.
  function drop(dragged, target, panes) {
    const items = last?.arrangement.items;
    const from = items?.get(dragged), to = items?.get(target);
    if (!from || !to || dragged === target) return;
    if (from.columns) {
      if (to.columns && from.folder && to.folder && from.machine === to.machine) folders.reorder(from.machine, from.folder.id, to.folder.id);
      return;
    }
    dropSpace(from, to, panes);
  }

  // The folders of this computer and of every machine that is ready.
  function refresh(machines) {
    const ready = machines.filter((machine) => machine.layout === "ready").map((machine) => machine.name ?? null);
    return folders.refresh([...new Set([null, ...ready])]);
  }

  // "New space here" in a folder's menu: the first new space on that machine goes in that folder.
  function adopt(spaces, now) {
    const want = host.shared("space-folders.new");
    if (!want) return;
    const before = new Set(want.before);
    const fresh = spaces.find((space) => !before.has(space.id) && (!want.id || machineOf(space) === (want.machine ?? null)));
    if (fresh || now > want.until) host.setShared("space-folders.new", null);
    if (fresh && want.id && folders.of(want.machine ?? null).list.some((folder) => folder.id === want.id)) folders.place(fresh, want.id, []);
  }

  return { view, toggle, drop, refresh, adopt };
}
