// How the bar's cells lie, left to right: groups (a folder with its spaces, or one loose space) in live-sort order,
// the spaces inside a folder in the same order, what is folded or opened by focus, and the folded cell a hover
// unfolds in place (the peek), its group held where it was. Pure: no host module.
import { folderOf } from "./folder-rules.mjs";
import { FOLDED_COL, MIN_COL } from "./logic.mjs";

/** How urgent each status is; a space without agents ranks 0. @type {Record<import("./bar.mjs").Status, number>} */
export const RANK = { blocked: 4, done: 3, working: 2, idle: 1 };
const rankOf = (status) => RANK[status] ?? 0;
const byUrgency = (a, b) => b.rank - a.rank || a.order - b.order;
const machineKey = (machine) => machine ?? "";

/** @type {(cells: import("./bar.mjs").Cell[]) => { band: import("./bar.mjs").Group|null, cells: import("./bar.mjs").Cell[] }[]} */
export function bandRuns(cells) {
  const runs = [];
  for (const cell of cells) {
    const last = runs[runs.length - 1];
    if (last && (last.band?.key ?? null) === (cell.band?.key ?? null)) last.cells.push(cell);
    else runs.push({ band: cell.band, cells: [cell] });
  }
  return runs;
}

/**
 * What a peek of the folded cell `key` keeps while it is shown: the space order of the cell's group and the group's
 * index among the groups of `arrangement`, the bar as it was when the peek opened. `empty` for a folder without
 * spaces, which has nothing to unfold. Null for a key the arrangement does not hold.
 * @type {(arrangement: import("./bar.mjs").Arrangement, key: string) => import("./bar.mjs").Frozen|null}
 */
export function peekRegion(arrangement, key) {
  const item = arrangement.items.get(key);
  if (!item) return null;
  const group = "columns" in item ? item : arrangement.items.get(item.groupKey);
  const groups = [...new Set(arrangement.cells.map((cell) => ("groupKey" in cell.item ? cell.item.groupKey : cell.key)))];
  return { key, order: group.columns.map((column) => column.space.id), index: groups.indexOf(group.key), empty: group.columns.length === 0 };
}

/**
 * @type {() => {
 *   arrange: (input: import("./bar.mjs").Snapshot & {
 *     folders: (machine: string|null) => import("./bar.mjs").FolderData,
 *     spaceFolded: (id: string) => boolean,
 *     frozen?: import("./bar.mjs").Frozen,
 *   }) => import("./bar.mjs").Arrangement,
 *   forget: (key: string) => boolean,
 * }}
 */
export function createLayout() {
  // What focus was when the bar first saw it, and the folded items that focus has opened since.
  const seen = { active: undefined, agent: undefined };
  const opening = new Set();

  function columnsOf({ spaces, agents }) {
    return spaces.map((space, order) => {
      const mine = agents.filter((agent) => agent.space === space.id);
      const rank = Math.max(0, ...mine.map((agent) => rankOf(agent.status)));
      return { key: `space:${space.id}`, space, agents: mine, rank, order, groupKey: null };
    });
  }

  // Base order: this computer first, then machines by name; per machine its folders in list order, then its
  // loose spaces in herdr's order.
  function groupsOf(input, columns) {
    const names = [...new Set(columns.map((column) => column.space.machine ?? null))].sort((a, b) => (a === null ? -1 : b === null ? 1 : a < b ? -1 : a > b ? 1 : 0));
    if (!names.includes(null)) names.unshift(null);
    const groups = [];
    for (const machine of names) {
      const data = input.folders(machine);
      const folders = data.list.map((folder) => ({ key: `folder:${machineKey(machine)}:${folder.id}`, machine, folder, columns: [] }));
      const loose = [];
      for (const column of columns.filter((c) => (c.space.machine ?? null) === machine)) {
        const id = folderOf(column.space, data, input.panes);
        const group = folders.find((candidate) => candidate.folder.id === id);
        if (group) group.columns.push(column);
        else loose.push({ key: column.key, machine, folder: null, columns: [column] });
      }
      groups.push(...folders, ...loose);
    }
    groups.forEach((group, order) => {
      group.order = order;
      for (const column of group.columns) column.groupKey = group.key;
      group.agents = [];
    });
    return groups;
  }

  function ready(machines, machine) {
    const entry = machines.find((candidate) => (candidate?.name || null) === machine);
    return entry ? entry.layout === "ready" : machine === null;
  }

  // Opens the folded items that hold a space focus moved to, and closes those that no longer hold focus.
  function follow(input, items) {
    const active = input.spaces.find((space) => space.active);
    const focused = input.agents.find((agent) => agent.focused);
    const moved = [];
    if (active && ready(input.machines, active.machine ?? null)) {
      if (seen.active !== undefined && active.id !== seen.active) moved.push(active.id);
      seen.active = active.id;
    }
    const home = focused && input.spaces.find((space) => space.id === focused.space);
    if (focused && home && ready(input.machines, home.machine ?? null)) {
      if (seen.agent !== undefined && focused.address !== seen.agent) moved.push(focused.space);
      seen.agent = focused.address;
    }
    for (const id of moved) {
      const column = items.get(`space:${id}`);
      if (!column) continue;
      if (input.spaceFolded(id)) opening.add(column.key);
      const group = items.get(column.groupKey);
      if (group.folder?.folded) opening.add(group.key);
    }
    const holding = new Set([active?.id, focused?.space].filter(Boolean));
    for (const key of [...opening]) {
      const item = items.get(key);
      const holds = item && (item.columns ? item.columns.some((column) => holding.has(column.space.id)) : holding.has(item.space.id));
      if (!holds) opening.delete(key);
    }
  }

  // A folder is folded when it has no spaces, or is stored folded and focus did not open it; a peek unfolds it.
  function cellsOf(groups, input) {
    const peeked = input.frozen?.key;
    const cells = [];
    for (const group of groups) {
      const folded = Boolean(group.folder) && (group.columns.length === 0 || (group.folder.folded && !opening.has(group.key)));
      if (folded && !(peeked === group.key && group.columns.length > 0)) {
        cells.push({ key: group.key, shape: "strip", width: FOLDED_COL, band: null, item: group, active: group.columns.some((c) => c.space.active) });
        continue;
      }
      for (const column of group.columns) {
        const shut = input.spaceFolded(column.space.id) && !opening.has(column.key);
        const strip = shut && peeked !== column.key;
        const peek = folded || (shut && peeked === column.key);
        cells.push({ key: column.key, shape: strip ? "strip" : "column", width: strip ? FOLDED_COL : MIN_COL, band: group.folder ? group : null, item: column, active: Boolean(column.space.active), peeked: peek });
      }
    }
    return cells;
  }

  // The peeked cell's group keeps the space order and the index it had when the peek opened.
  function freeze(groups, items, frozen) {
    const item = items.get(frozen.key);
    if (!item) return;
    const group = items.get(item.groupKey ?? item.key);
    const at = (column) => { const index = frozen.order.indexOf(column.space.id); return index < 0 ? Infinity : index; };
    group.columns.sort((a, b) => at(a) - at(b) || byUrgency(a, b));
    groups.splice(groups.indexOf(group), 1);
    groups.splice(Math.min(frozen.index, groups.length), 0, group);
  }

  // Agents of open cells in bar order, then those of folded cells. A hover-unfolded cell is folded for this: the
  // peek is temporary and agent.next stays where it was.
  function agentOrderOf(cells, items, frozen) {
    const open = [], folded = [];
    let peek = false;
    for (const cell of cells) {
      if (!cell.peeked) (cell.shape === "column" ? open : folded).push(...cell.item.agents);
      else if (!peek) { peek = true; folded.push(...items.get(frozen.key).agents); }
    }
    return [...open, ...folded].map((agent) => agent.address);
  }

  function arrange(input) {
    const columns = columnsOf(input);
    const groups = groupsOf(input, columns);
    for (const group of groups) {
      group.columns.sort(byUrgency);
      group.agents = group.columns.flatMap((column) => column.agents);
      group.rank = Math.max(0, ...group.columns.map((column) => column.rank));
    }
    const items = new Map([...groups, ...columns].map((item) => [item.key, item]));
    follow(input, items);
    groups.sort(byUrgency);
    if (input.frozen) freeze(groups, items, input.frozen);
    const cells = cellsOf(groups, input);
    return { cells, items, agentOrder: agentOrderOf(cells, items, input.frozen) };
  }

  return { arrange, forget: (key) => opening.delete(key) };
}
