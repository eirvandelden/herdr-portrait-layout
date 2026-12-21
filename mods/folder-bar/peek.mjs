// Which folded cell a hover unfolds in place in the bar. A peek opens when the pointer is on a folded strip, keeps
// its space order and its group's index while its key stays, and folds back `delay` ms after the pointer has left
// both the strip and the unfolded cell. The unfolded cell reports the pointer on every move in the window, so a
// cell that moves out from under the pointer (a switch to a strip right of a wider peek, a windowed shift) still
// learns that the pointer left it. Any report from the unfolded cell, on or off, counts the strip as left: the
// strip is no longer drawn, so it cannot report the pointer leaving. Only a report starts the fold-back, never the
// clock alone, so a peek under a still pointer stays and never folds and reopens in a loop. A folded cell with
// nothing to unfold (an empty folder) never opens a peek. Pure: the caller passes the time.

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
    // The pointer on or off the cell the peek of `key` unfolded: its hover, or a move in the window.
    hoverOpen(key, on, now) {
      if (current?.key !== key) return;
      over = new Set(["open"]);
      if (on) closeAt = null;
      else leave("open", now);
    },
    shown(now) {
      if (current && closeAt !== null && now >= closeAt) reset();
      return current;
    },
    wakeIn: (now) => (current && closeAt !== null ? Math.max(0, closeAt - now) : null),
    close: reset,
  };
}
