// Which spaces Etienne folded, in this mod's own storage. Nothing prunes the list: a stale id is harmless, and
// any prune can race a space list that is still loading.
import { isStringArray, readJson, writeJson } from "./logic.mjs";

/**
 * @type {(storage: { getItem: (key: string) => string|null, setItem: (key: string, value: string) => unknown }) => {
 *   has: (spaceId: string) => boolean,
 *   toggle: (spaceId: string) => void,
 * }}
 */
export function createSpaceFolds(storage) {
  // Plan 1 kept the spaces that focus opened under "peeked"; they were folded before, so they fold again.
  const folded = new Set([...readJson(storage, "folded", [], isStringArray), ...readJson(storage, "peeked", [], isStringArray)]);
  return {
    has: (spaceId) => folded.has(spaceId),
    toggle(spaceId) {
      if (!folded.delete(spaceId)) folded.add(spaceId);
      writeJson(storage, "folded", [...folded]);
      writeJson(storage, "peeked", []);
    },
  };
}
