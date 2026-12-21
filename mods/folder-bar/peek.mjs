// Which folded cell is peeked open over the bar, and where. A peek opens when the pointer is on a folded cell,
// keeps its anchor and its space order while its key stays, and closes `delay` ms after the pointer has left
// both the cell and the peek layer. A folded cell with nothing to peek (an empty folder) never opens one, and
// a cell under the drawn layer never changes it: the pointer is on the layer then, whatever hover the cell
// beneath still gets. Pure: the caller passes the time.

/**
 * A folded cell of the bar: its key, the left edge and width of its slot, and its space order. `empty` when
 * it has nothing to peek.
 * @typedef {{ key: string, anchor: number, width?: number, order: string[], empty?: boolean }} PeekRegion
 */

/**
 * @type {(options?: { delay?: number }) => {
 *   hover: (region: PeekRegion | "layer", on: boolean, now: number) => void,
 *   place: (box: { left: number, width: number }) => void,
 *   shown: (now: number) => { key: string, anchor: number, order: string[] } | null,
 *   wakeIn: (now: number) => number | null,
 *   close: () => void,
 * }}
 */
export function createPeek({ delay = 400 } = {}) {
  let current = null; // { key, anchor, order }
  let over = new Set(); // "layer" and the key of the folded cell, while the pointer is on them
  let closeAt = null;
  let box = null; // where the layer of the current peek was last drawn

  function reset() { current = null; over = new Set(); closeAt = null; box = null; }

  function enter(region) {
    if (current?.key !== region.key) { current = { key: region.key, anchor: region.anchor, order: region.order }; over = new Set(); box = null; }
    over.add(region.key);
    closeAt = null;
  }

  // Another cell whose whole slot lies inside the drawn layer.
  function covered({ key, anchor, width = 0 }) {
    if (!current || !box || current.key === key) return false;
    return anchor >= box.left && anchor + width <= box.left + box.width;
  }

  return {
    hover(region, on, now) {
      if (region === "layer") {
        if (!current) return;
        if (on) { over.add("layer"); closeAt = null; } else over.delete("layer");
      } else if (region.empty || covered(region)) {
        return;
      } else if (on) {
        enter(region);
        return;
      } else if (current?.key === region.key) over.delete(region.key);
      if (current && over.size === 0 && closeAt === null) closeAt = now + delay;
    },
    place(drawn) { if (current) box = drawn; },
    shown(now) {
      if (current && closeAt !== null && now >= closeAt) reset();
      return current;
    },
    wakeIn: (now) => (current && closeAt !== null ? Math.max(0, closeAt - now) : null),
    close: reset,
  };
}

/**
 * Where the peek layer lies in the bar: it starts at the anchor, as wide as its content but never wider than the
 * bar, and the bar's right edge stops it.
 * @type {(box: { anchor: number, content: number, bar: number }) => { left: number, width: number }}
 */
export function peekBox({ anchor, content, bar }) {
  const width = Math.min(content, bar);
  return { left: Math.max(0, Math.min(anchor, bar - width)), width };
}
