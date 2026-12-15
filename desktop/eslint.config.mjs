// Lint for the PC app (the web app's eslint ignores desktop/**).
import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist/**", "release/**", "node_modules/**", "vendor/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.ts", "**/*.mts"],
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
      // The renderers build HTML from escaped strings on purpose (esc()); eval-like APIs are never used.
      "no-eval": "error",
      "no-implied-eval": "error",
      "no-new-func": "error",
      // Control characters are matched on purpose: they are what the input checks refuse.
      "no-control-regex": "off",
    },
  },
  {
    files: ["*.mjs", "scripts/**/*.mjs"],
    languageOptions: { globals: { process: "readonly", console: "readonly", URL: "readonly", fetch: "readonly", Buffer: "readonly" } },
  },
);
