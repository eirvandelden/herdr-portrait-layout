import js from "@eslint/js";

export default [
  { ignores: ["mods/**", "node_modules/**", "test/upstream/**"] },
  js.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: { console: "readonly", process: "readonly", URL: "readonly" },
    },
  },
];
