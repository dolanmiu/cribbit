import js from "@eslint/js";
import { plugin as shadcn } from "@shadcn/lint";
import { defineConfig, globalIgnores } from "eslint/config";
import simpleImportSort from "eslint-plugin-simple-import-sort";
import testingLibrary from "eslint-plugin-testing-library";
import unicorn from "eslint-plugin-unicorn";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores([
    "coverage/**",
    "**/dist/**",
    "**/dist-e2e/**",
    "**/target/**",
    "**/.turbo/**",
    "**/.docusaurus/**",
    "packages/docs/build/**",
    ".agents/**",
    ".claude/**",
  ]),
  {
    files: ["**/*.{js,jsx,ts,tsx,mjs,cjs,mts,cts}"],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    plugins: {
      shadcn,
      "simple-import-sort": simpleImportSort,
      unicorn,
    },
    settings: {
      shadcn: {
        // The apps have no components.json, so name core's shared components here.
        ui: "@punktown/core/ui/components",
      },
    },
    rules: {
      "@typescript-eslint/consistent-type-definitions": ["error", "type"],
      // Functions are written one way: an arrow assigned to a const (`export const myFunc = () =>`),
      // never with `function`. Methods keep their shorthand, and a generator, which has no arrow
      // form, may still use it.
      "no-restricted-syntax": [
        "error",
        {
          selector: "FunctionDeclaration[generator=false]",
          message: "Write it as an arrow function: `export const myFunc = () => …`.",
        },
        {
          selector:
            "FunctionExpression[generator=false]:not(MethodDefinition > FunctionExpression, Property[method=true] > FunctionExpression, Property[kind='get'] > FunctionExpression, Property[kind='set'] > FunctionExpression)",
          message: "Write it as an arrow function: `const myFunc = () => …`.",
        },
      ],
      // Aim for about 300 lines; past 400 a file has more than one job and should be split.
      "max-lines": ["error", { max: 400, skipBlankLines: false, skipComments: false }],
      "simple-import-sort/imports": [
        "error",
        {
          groups: [["^(?!@punktown(?:/|$))(?:node:|@?\\w)"], ["^@punktown(?:/|$)"], ["^\\."]],
        },
      ],
    },
  },
  {
    files: ["**/*.tsx"],
    rules: {
      "unicorn/filename-case": [
        "error",
        {
          cases: {
            pascalCase: true,
          },
          checkDirectories: false,
        },
      ],
    },
  },
  {
    // Docusaurus derives routes from page file names, so they must stay lowercase.
    files: ["packages/docs/src/pages/**/*.tsx"],
    rules: {
      "unicorn/filename-case": "off",
    },
  },
  {
    // The shadcn CLI generates and later diffs these by their kebab-case registry names.
    files: ["packages/core/src/ui/components/**/*.tsx"],
    rules: {
      "unicorn/filename-case": "off",
    },
  },
  {
    files: ["**/*.test.{ts,tsx}"],
    extends: [testingLibrary.configs["flat/react"]],
  },
]);
