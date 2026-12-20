import { defineConfig } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTypeScript,
  {
    rules: {
      // Track these new diagnostics with per-file counts in eslint-suppressions.json.
      // New occurrences fail lint, including in previously unaffected components.
      "react-hooks/incompatible-library": "error",
      "@next/next/no-location-assign-relative-destination": "error",
      "@typescript-eslint/no-unused-vars": "off",
      "@typescript-eslint/no-explicit-any": "off",
    },
  },
]);
