// The folder rules of the shared folders, as the space-folders mod applies them: which folder a space is in,
// and how a fold, a drag or a reorder changes a machine's folders. Pure: no host module, no IO.
// Copied from folders.js of the space-folders mod (MIT, Copyright (c) 2026 Jankees van Woezik, see NOTICE),
// changed: the functions take their data as arguments instead of reading shared state, and a change returns
// new data instead of saving it.

// A folder rule: "~" is any home, "*" any one folder name, and a rule starting with neither "/" nor "~" is a
// folder name at any depth. Patterns compile once.
const compiled = new Map();
function rule(pattern) {
  const p = pattern.trim().replace(/\/+$/, "");
  if (!p) return null;
  if (!compiled.has(p)) {
    const body = p.replace(/^~/, "\u0000").split("*").map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join("[^/]*")
      .replace("\u0000", "(?:/home/[^/]+|/Users/[^/]+|/root)");
    compiled.set(p, new RegExp(`${/^[/~]/.test(p) ? "^" : "(?:^|/)"}${body}(?:/|$)`));
  }
  return compiled.get(p);
}

// How deep into the path a folder's rules reach: 0 when none match. A rule that takes ~/code/client wins over
// one that takes ~/code; a bare "*" reaches least but still counts.
const reach = (folder, path) => !path ? 0 : Math.max(0, ...(folder.match ?? "").split(",").map((pattern) => {
  const found = rule(pattern)?.exec(path);
  return found ? 1 + found.index + found[0].replace(/\/$/, "").length : 0;
}));

// Where a space is now: its first terminal's live folder, else where it was made.
const placeOf = (space, panes) => {
  const tabs = new Set((space.tabs ?? []).map((tab) => tab.id));
  return panes.find((pane) => tabs.has(pane.tab) && pane.cwd)?.cwd || space.folder;
};

// A space's id on the machine it lives on: a remote id is "<machine>/<id>".
const localId = (space) => (space.machine ? space.id.slice(space.machine.length + 1) : space.id);

// The folder whose rules reach deepest; the first one on a tie.
function deepest(list, score) {
  let best = null, most = 0;
  for (const folder of list) {
    const reached = score(folder);
    if (reached > most) { best = folder; most = reached; }
  }
  return best?.id ?? null;
}

/**
 * Where a space goes: where it was dragged (or "" for out of every folder), else the folder whose rules reach
 * deepest into the folder it works in. Null when it is in none.
 * @type {(space: object, data: import("./bar.mjs").FolderData, panes: object[]) => string|null}
 */
export function folderOf(space, { list, of }, panes) {
  const id = of[localId(space)];
  if (id !== undefined) return list.some((folder) => folder.id === id) ? id : null;
  return deepest(list, (folder) => reach(folder, placeOf(space, panes)));
}

/** @type {(data: import("./bar.mjs").FolderData, folderId: string) => import("./bar.mjs").FolderData} */
export function toggled(data, folderId) {
  if (!data.list.some((folder) => folder.id === folderId)) return data;
  return { ...data, list: data.list.map((folder) => (folder.id === folderId ? { ...folder, folded: !folder.folded } : folder)) };
}

/** @type {(data: import("./bar.mjs").FolderData, from: string, to: string) => import("./bar.mjs").FolderData} */
export function reordered(data, from, to) {
  const list = [...data.list];
  const i = list.findIndex((folder) => folder.id === from);
  const j = list.findIndex((folder) => folder.id === to);
  if (i < 0 || j < 0 || i === j) return data;
  list.splice(j, 0, ...list.splice(i, 1));
  return { ...data, list };
}

/**
 * A space dropped into a folder, or out of every folder with null: only into a folder that exists. Out of a
 * folder its rules would put it in, it stays out ("").
 * @type {(data: import("./bar.mjs").FolderData, space: object, folderId: string|null, panes: object[]) => import("./bar.mjs").FolderData}
 */
export function placed(data, space, folderId, panes) {
  if (folderId && !data.list.some((folder) => folder.id === folderId)) return data;
  const id = localId(space);
  const of = { ...data.of };
  if (folderId) of[id] = folderId;
  else if (folderOf(space, data, panes)) of[id] = "";
  else delete of[id];
  const same = Object.keys(of).length === Object.keys(data.of).length && Object.entries(of).every(([key, value]) => data.of[key] === value);
  return same ? data : { ...data, of };
}

/** The data in a file's text, or null when it is empty or broken. @type {(text: string) => import("./bar.mjs").FolderData|null} */
export function parsed(text) {
  try {
    const data = JSON.parse(text);
    if (data === null || typeof data !== "object" || Array.isArray(data)) return null;
    const of = data.of !== null && typeof data.of === "object" && !Array.isArray(data.of) ? data.of : {};
    return { list: Array.isArray(data.list) ? data.list : [], of, at: Number.isFinite(data.at) ? data.at : 0 };
  } catch {
    return null;
  }
}
