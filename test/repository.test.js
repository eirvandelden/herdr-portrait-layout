// Spec of what the installer links and what a release states: the tracked files, the ignored generated
// files, the mods' imports and names, NOTICE, and the changelog.
import assert from "node:assert/strict";
import { existsSync, lstatSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, relative } from "node:path";
import { test } from "node:test";
import { ROOT, git, importSpecifiers, localImports, modFile, resolveImport } from "./helpers.js";

const HOST_MODULES = ["herdr", "gpui-kit", "gpui-base", "fs/promises"];
const RIGHT_SIDEBAR_MODS = ["tabs-right", "pane-right"];
const MODS = ["folder-bar", "pane-header", "tabs-bottom"];
const SHIPPED_MODS = join(homedir(), ".config/herdr-app/mods");
const EXPECTED_FILES = [
  "layouts/landscape.json",
  "layouts/portrait.json",
  ...[
    "bar.mjs", "chevron-left.svg", "chevron-right.svg", "fold.svg", "folder-rules.mjs", "folder.svg", "layout.mjs", "logic.mjs", "main.js",
    "mod.json", "peek.mjs", "plus.svg", "server.svg", "shared-folders.mjs", "space-folds.mjs", "spinner.svg", "stack.mjs", "unfold.svg",
  ].map((name) => `mods/folder-bar/${name}`),
  ...["close.svg", "main.js", "mod.json", "split-down.svg", "split-right.svg", "unzoom.svg", "zoom.svg"].map((name) => `mods/pane-header/${name}`),
  ...["main.js", "mod.json", "win-close.svg", "win-max.svg", "win-min.svg", "win-restore.svg"].map((name) => `mods/tabs-bottom/${name}`),
];

const trackedFiles = (...paths) => git("ls-files", "-z", "--", ...paths).stdout.split("\0").filter(Boolean).sort();
const sourceFiles = (mod) => readdirSync(join(ROOT, "mods", mod)).filter((name) => /\.(js|mjs)$/.test(name));
const shippedModNames = () =>
  readdirSync(SHIPPED_MODS, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !lstatSync(join(SHIPPED_MODS, entry.name)).isSymbolicLink())
    .map((entry) => entry.name);

test("tracks exactly the portrait and landscape layouts and the three mods under layouts/ and mods/", () => {
  assert.deepEqual(trackedFiles("layouts", "mods"), [...EXPECTED_FILES].sort());
});

test("ignores the files herdr-app generates in each mod", () => {
  for (const mod of MODS) {
    for (const name of ["jsconfig.json", "herdr.d.ts", "gpui-kit.d.ts"]) {
      assert.equal(git("check-ignore", "-q", `mods/${mod}/${name}`).status, 0, `mods/${mod}/${name}`);
    }
  }
});

test("every local import resolves inside its own mod folder", () => {
  for (const mod of MODS) {
    const folder = join(ROOT, "mods", mod);
    for (const name of sourceFiles(mod)) {
      const file = join(folder, name);
      for (const specifier of localImports(file)) {
        const target = resolveImport(file, specifier);
        assert.ok(!relative(folder, target).startsWith(".."), `${mod}/${name} imports ${specifier}, outside its folder`);
        assert.ok(existsSync(target), `${mod}/${name} imports ${specifier}, which does not exist`);
      }
    }
  }
});

test("every other import is a host module or fs/promises", () => {
  for (const mod of MODS) {
    for (const name of sourceFiles(mod)) {
      const others = importSpecifiers(join(ROOT, "mods", mod, name)).filter((specifier) => !specifier.startsWith("."));

      assert.deepEqual(others.filter((specifier) => !HOST_MODULES.includes(specifier)), [], `${mod}/${name}`);
    }
  }
});

test(
  "no mod shares a name with a shipped or right-sidebar mod",
  { skip: existsSync(SHIPPED_MODS) ? false : "no ~/.config/herdr-app/mods" },
  () => {
    const taken = [...shippedModNames(), ...RIGHT_SIDEBAR_MODS];

    assert.deepEqual(MODS.filter((mod) => taken.includes(mod)), []);
    assert.deepEqual(readdirSync(join(ROOT, "mods")).filter((mod) => taken.includes(mod)), []);
  },
);

// The files that are copies of other projects' files. folder-bar's other modules are this repository's own, MIT.
const COPIED = [
  "layouts/portrait.json", "layouts/landscape.json",
  "mods/tabs-bottom/main.js", "mods/tabs-bottom/mod.json", "mods/tabs-bottom/win-close.svg", "mods/tabs-bottom/win-max.svg",
  "mods/tabs-bottom/win-min.svg", "mods/tabs-bottom/win-restore.svg",
  "mods/pane-header/main.js", "mods/pane-header/mod.json", "mods/pane-header/close.svg", "mods/pane-header/split-down.svg",
  "mods/pane-header/split-right.svg", "mods/pane-header/unzoom.svg", "mods/pane-header/zoom.svg",
  "mods/folder-bar/main.js", "mods/folder-bar/logic.mjs", "mods/folder-bar/mod.json", "mods/folder-bar/chevron-left.svg",
  "mods/folder-bar/chevron-right.svg", "mods/folder-bar/fold.svg", "mods/folder-bar/folder.svg", "mods/folder-bar/plus.svg",
  "mods/folder-bar/server.svg", "mods/folder-bar/spinner.svg", "mods/folder-bar/unfold.svg", "mods/folder-bar/folder-rules.mjs",
  "test/folder_bar_logic.test.js", "test/fake-home.mjs",
];

test("NOTICE names every copied file", () => {
  const notice = readFileSync(join(ROOT, "NOTICE"), "utf8");
  const lines = notice.split("\n");

  for (const path of COPIED) {
    const named = notice.includes(path) || lines.some((line) => line.includes(`${dirname(path)}/`) && line.includes(basename(path)));
    assert.ok(named, `NOTICE does not name ${path}`);
  }
  assert.ok(notice.includes("Copyright 2026 Miguel Chitiva Diaz"));
  assert.ok(notice.includes("8d64419a3a6934d3d2a0e26e8a7e139650b1985e"));
  assert.ok(notice.includes("mods/sheet-pane/main.js"));
  assert.ok(notice.includes("Copyright (c) 2026 Lucide Icons and Contributors"));
  assert.ok(notice.includes("Copyright (c) 2013-present Cole Bemis"));
  assert.ok(notice.includes("Copyright (c) 2026 Jankees van Woezik"));
});

test("only folder-rules.mjs carries the space-folders code, under its MIT notice", () => {
  const rules = modFile("folder-bar", "folder-rules.mjs");

  assert.match(rules, /MIT, Copyright \(c\) 2026 Jankees van Woezik/);
  for (const name of sourceFiles("folder-bar").filter((file) => file !== "folder-rules.mjs")) {
    assert.equal(modFile("folder-bar", name).includes("Jankees van Woezik"), false, name);
  }
  assert.ok(COPIED.every((path) => trackedFiles(path).length === 1), "COPIED names a file that is not tracked");
});

test("the package version has a changelog section", () => {
  const { version } = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
  const changelog = readFileSync(join(ROOT, "CHANGELOG.md"), "utf8");

  assert.match(version, /^\d+\.\d+\.\d+$/);
  assert.ok(new RegExp(`^## ${version.replaceAll(".", "\\.")}\\b`, "m").test(changelog), `CHANGELOG.md has no ## ${version}`);
});
