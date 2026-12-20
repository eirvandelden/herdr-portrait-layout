// Which folded cell is peeked open over the bar, and where. A peek opens when the pointer is on a folded cell,
// keeps its anchor and its space order while its key stays, and closes `delay` ms after the pointer has left
// both the cell and the peek layer. Pure: the caller passes the time.

/**
 * @type {(options?: { delay?: number }) => {
 *   hover: (region: { key: string, anchor: number, order: string[] } | "layer", on: boolean, now: number) => void,
 *   shown: (now: number) => { key: string, anchor: number, order: string[] } | null,
 *   wakeIn: (now: number) => number | null,
 *   close: () => void,
 * }}
 */
export function createPeek({ delay = 400 } = {}) {
  let current = null; // { key, anchor, order }
  let over = new Set(); // "layer" and the key of the folded cell, while the pointer is on them
  let closeAt = null;

  function enter(region) {
    if (current?.key !== region.key) { current = { key: region.key, anchor: region.anchor, order: region.order }; over = new Set(); }
    over.add(region.key);
    closeAt = null;
  }

  return {
    hover(region, on, now) {
      if (region === "layer") {
        if (!current) return;
        if (on) { over.add("layer"); closeAt = null; } else over.delete("layer");
      } else if (on) {
        enter(region);
        return;
      } else if (current?.key === region.key) over.delete(region.key);
      if (current && over.size === 0 && closeAt === null) closeAt = now + delay;
    },
    shown(now) {
      if (current && closeAt !== null && now >= closeAt) { current = null; over = new Set(); closeAt = null; }
      return current;
    },
    wakeIn: (now) => (current && closeAt !== null ? Math.max(0, closeAt - now) : null),
    close() { current = null; over = new Set(); closeAt = null; },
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
