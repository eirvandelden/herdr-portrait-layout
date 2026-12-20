// How the bar's cells lie, left to right: groups (a folder with its spaces, or one loose space) in live-sort order,
// the spaces inside a folder in the same order, and what is folded or opened by focus. Pure: no host module.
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
 * @type {() => {
 *   arrange: (input: import("./bar.mjs").Snapshot & {
 *     folders: (machine: string|null) => import("./bar.mjs").FolderData,
 *     spaceFolded: (id: string) => boolean,
 *     frozen?: { key: string, order: string[] },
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

  function cellsOf(groups, input) {
    const cells = [];
    for (const group of groups) {
      const open = !group.folder || (group.columns.length > 0 && !(group.folder.folded && !opening.has(group.key)));
      if (!open) {
        cells.push({ key: group.key, shape: "strip", width: FOLDED_COL, band: null, item: group, active: group.columns.some((c) => c.space.active) });
        continue;
      }
      for (const column of group.columns) {
        const folded = input.spaceFolded(column.space.id) && !opening.has(column.key);
        cells.push({ key: column.key, shape: folded ? "strip" : "column", width: folded ? FOLDED_COL : MIN_COL, band: group.folder ? group : null, item: column, active: Boolean(column.space.active) });
      }
    }
    return cells;
  }

  function peekCells(items, input, frozen) {
    const item = items.get(frozen.key);
    if (!item) return null;
    if (!item.columns) return [{ key: item.key, shape: "column", width: MIN_COL, band: null, item, active: Boolean(item.space.active) }];
    const index = (column) => { const at = frozen.order.indexOf(column.space.id); return at < 0 ? Infinity : at; };
    const columns = [...item.columns].sort((a, b) => index(a) - index(b) || byUrgency(a, b));
    return columns.map((column) => {
      const folded = input.spaceFolded(column.space.id);
      return { key: column.key, shape: folded ? "strip" : "column", width: folded ? FOLDED_COL : MIN_COL, band: item, item: column, active: Boolean(column.space.active) };
    });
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
    const cells = cellsOf(groups, input);
    const open = cells.filter((cell) => cell.shape === "column").flatMap((cell) => cell.item.agents);
    const folded = cells.filter((cell) => cell.shape === "strip").flatMap((cell) => cell.item.agents);
    const peek = input.frozen ? peekCells(items, input, input.frozen) : null;
    return { cells, items, agentOrder: [...open, ...folded].map((agent) => agent.address), peek };
  }

  return { arrange, forget: (key) => opening.delete(key) };
}
