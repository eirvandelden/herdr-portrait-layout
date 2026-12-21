import js from "@eslint/js";

export default [
  // The clones and the kept copy `logic.mjs` keep their sources' code: a fix would break the minimal diff.
  { ignores: ["mods/tabs-bottom/**", "mods/pane-header/**", "mods/folder-bar/logic.mjs", "node_modules/**", "test/upstream/**"] },
  js.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: { console: "readonly", process: "readonly", URL: "readonly" },
    },
  },
  // folder-bar's own modules run in herdr-app's QuickJS, which has localStorage.
  { files: ["mods/folder-bar/**"], languageOptions: { globals: { localStorage: "readonly" } } },
];
