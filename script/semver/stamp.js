/** This repository's stamp: the files a release writes and the checks it runs first. */
export const VERSION_PATH = "package.json";
export const LOCK_PATH = "package-lock.json";
export const CHANGELOG_PATH = "CHANGELOG.md";
export const PATHS = [VERSION_PATH, LOCK_PATH, CHANGELOG_PATH];
export const CHECKS = [["npm", "test"]];

/** @type {(source: string) => string} */
export function versionIn(source) {
  return String(JSON.parse(source).version ?? "");
}

/** @type {(source: string, version: import("./version.js").Version) => string} */
export function versionSource(source, version) {
  const data = JSON.parse(source);
  data.version = version.toString();
  if (data.packages?.[""]) data.packages[""].version = version.toString();
  return `${JSON.stringify(data, null, 2)}\n`;
}

/** @type {(text: string, release: import("./release.js").Release) => string} */
export function changelogText(text, release) {
  const notes = release.notes();
  const heading = /^## .*$/m.exec(notes)[0];
  if (text.includes(`${heading}\n`)) throw new Error(`${heading} exists`);
  const first = text.search(/^## \d/m);
  if (first === -1) throw new Error("no release heading in the changelog");
  return `${text.slice(0, first)}${notes}\n${text.slice(first)}`;
}
