import { defineConfig } from "eslint/config"
import js from "@eslint/js"
import tseslint from "typescript-eslint"

export default defineConfig(
  { ignores: ["dist/**", "tests/fixtures/**", "src/templates/**"] },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    // TODO(#115): remove once tests no longer use any
    files: ["tests/**"],
    rules: { "@typescript-eslint/no-explicit-any": "off" },
  },
)