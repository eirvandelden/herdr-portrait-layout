// Which folded cell a hover unfolds in place in the bar. A peek opens when the pointer is on a folded strip, keeps
// its space order and its group's index while its key stays, and folds back `delay` ms after the pointer has left
// both the strip and the unfolded cell. Once the unfolded cell reports the pointer, the strip counts as left: it is
// no longer drawn, so it cannot report the pointer leaving. A folded cell with nothing to unfold (an empty folder)
// never opens a peek. Pure: the caller passes the time.

/**
 * @type {(options?: { delay?: number }) => {
 *   hover: (region: import("./bar.mjs").Frozen, on: boolean, now: number) => void,
 *   hoverOpen: (key: string, on: boolean, now: number) => void,
 *   shown: (now: number) => import("./bar.mjs").Frozen | null,
 *   wakeIn: (now: number) => number | null,
 *   close: () => void,
 * }}
 */
export function createPeek({ delay = 400 } = {}) {
  let current = null; // { key, order, index }
  let over = new Set(); // "strip" and "open" (the unfolded cell), while the pointer is on them
  let closeAt = null;

  function reset() { current = null; over = new Set(); closeAt = null; }

  function leave(part, now) {
    over.delete(part);
    if (current && over.size === 0 && closeAt === null) closeAt = now + delay;
  }

  return {
    // The pointer on or off a folded strip.
    hover(region, on, now) {
      if (region.empty) return;
      if (!on) {
        if (current?.key === region.key) leave("strip", now);
        return;
      }
      if (current?.key !== region.key) { current = { key: region.key, order: region.order, index: region.index }; over = new Set(); }
      over.add("strip");
      closeAt = null;
    },
    // The pointer on or off the cell the peek of `key` unfolded.
    hoverOpen(key, on, now) {
      if (current?.key !== key) return;
      if (!on) { leave("open", now); return; }
      over = new Set(["open"]);
      closeAt = null;
    },
    shown(now) {
      if (current && closeAt !== null && now >= closeAt) reset();
      return current;
    },
    wakeIn: (now) => (current && closeAt !== null ? Math.max(0, closeAt - now) : null),
    close: reset,
  };
}
