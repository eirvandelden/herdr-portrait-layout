// The stack: the bar drawn top to bottom in the landscape layout. Every decision it takes is here, pure and proven
// in node: its entries, the cells out of view and where the edge markers scroll, which entry to follow, and the
// markers' faces. `main.js` draws them. No host module.
import { bandRuns } from "./layout.mjs";

/** @typedef {{ key: string, kind: "band"|"cell"|"run", band: import("./bar.mjs").Group|null, cells: import("./bar.mjs").Cell[], end: boolean }} Entry */

/** The layout whose bar draws the stack. */
export const STACK_LAYOUT = "landscape";

/**
 * The stack's entries in live-sort order: a folder band before its first cell, each cell, and a peeked folder's
 * band with its cells as one entry. `end` marks the last entry of an open folder's group, so the stack can show
 * where the group stops.
 * @type {(cells: import("./bar.mjs").Cell[], peekKey: string|null) => Entry[]}
 */
export function stackEntries(cells, peekKey) {
  return bandRuns(cells).flatMap((run) => {
    if (run.band && run.band.key === peekKey) return [{ key: `run:${run.band.key}`, kind: "run", band: run.band, cells: run.cells, end: true }];
    const last = run.cells.length - 1;
    const own = run.cells.map((cell, at) => ({ key: cell.key, kind: "cell", band: run.band, cells: [cell], end: Boolean(run.band) && at === last }));
    return run.band ? [{ key: run.band.key, kind: "band", band: run.band, cells: [], end: false }, ...own] : own;
  });
}

// The cell an edge marker counts for an entry: the cell itself, or one stand-in for a run.
const countedFor = (entry) => (entry.kind === "run" ? { key: entry.band.key, shape: "column", band: null, item: entry.band, active: false } : entry.cells[0]);
const isCell = (entry) => entry.kind !== "band";

// The entry a click on ▲ scrolls to: the cell's own, or its band's when the cell is the band's first.
function stepUp(entries, at) {
  const before = entries[at - 1];
  return before?.kind === "band" && before.band.key === entries[at].band?.key ? at - 1 : at;
}

/**
 * The cells wholly out of view above and below, and the entry each edge marker scrolls to: the nearest wholly
 * hidden cell's entry, or its band's entry when it is the band's first cell (▲). A run's cells count as one. An
 * entry not yet measured counts as in view. `overflow` compares the content height with the bar's own height,
 * never with the scroll viewport (which the markers shrink) and never with the offset.
 * @type {(entries: Entry[], heights: Map<string, number>, view: { offset: number, viewport: number, content: number, bar: number }) => { overflow: boolean, above: import("./bar.mjs").Cell[], below: import("./bar.mjs").Cell[], up: number|null, down: number|null }}
 */
export function edgesOf(entries, heights, { offset, viewport, content, bar }) {
  const edges = { overflow: content > bar, above: [], below: [], up: null, down: null };
  if (!edges.overflow) return edges;
  let top = 0;
  for (const [at, entry] of entries.entries()) {
    const height = heights.get(entry.key);
    if (height === undefined) break;
    const bottom = top + height;
    if (isCell(entry) && bottom <= offset) { edges.above.push(countedFor(entry)); edges.up = stepUp(entries, at); }
    else if (isCell(entry) && top >= offset + viewport) { edges.below.push(countedFor(entry)); edges.down ??= at; }
    top = bottom;
  }
  return edges;
}

/**
 * The entry to scroll to, once per change of the active cell's key; null when the key did not change. A peek is
 * never followed: it unfolds where the pointer is.
 * @type {() => { target: (entries: Entry[], active: string|null) => number|null }}
 */
export function createFollow() {
  let last = null;
  return {
    target(entries, active) {
      if (!active || active === last) return null;
      last = active;
      const at = entries.findIndex((entry) => entry.cells.some((cell) => cell.key === active));
      const entry = entries[at];
      return !entry || entry.kind === "run" || entry.cells.some((cell) => cell.peeked) ? null : at;
    },
  };
}

/**
 * An edge marker's face: how many cells, the most urgent glyph among them (blocked, else working, else none),
 * and the tooltip.
 * @type {(hidden: import("./bar.mjs").Cell[]) => { count: number, glyph: "blocked"|"working"|null, tip: string }}
 */
export function markerOf(hidden) {
  const statuses = new Set(hidden.flatMap((cell) => cell.item.agents).map((agent) => agent.status));
  const glyph = ["blocked", "working"].find((status) => statuses.has(status)) ?? null;
  const nameOf = (cell) => (cell.item.columns ? cell.item.folder?.name : cell.item.space.name);
  return { count: hidden.length, glyph, tip: `${hidden.length} more: ${hidden.map(nameOf).join(", ")}` };
}
