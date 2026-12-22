// Every file in rules/ becomes its own lint rule, so two rules can never overwrite each other.
import { readdirSync, readFileSync } from "node:fs";
import tseslint from "typescript-eslint";

const rulesDir = new URL("./rules/", import.meta.url);
const rules = readdirSync(rulesDir)
  .filter((file) => file.endsWith(".json"))
  .map((file) => JSON.parse(readFileSync(new URL(file, rulesDir), "utf8")));

const plugin = {
  rules: Object.fromEntries(
    rules.map((rule) => [
      rule.name,
      {
        create: (context) =>
          Object.fromEntries(
            rule.selectors.map((selector) => [
              selector,
              (node) => context.report({ node, message: rule.message }),
            ]),
          ),
      },
    ]),
  ),
};

export default [
  { linterOptions: { noInlineConfig: true } },
  ...tseslint.configs.strict,
  ...rules.map((rule) => ({
    files: rule.files,
    ignores: rule.except,
    plugins: { factory: plugin },
    rules: { [`factory/${rule.name}`]: "error" },
  })),
];
