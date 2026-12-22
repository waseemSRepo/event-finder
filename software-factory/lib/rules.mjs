import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

/** Trust no rule until it has been seen to fail: each one must reject its bad example and allow its good ones. */
export async function proveRules(template) {
  const require = createRequire(join(template, "package.json"));
  const { ESLint } = await import(pathToFileURL(require.resolve("eslint")).href);
  const eslint = new ESLint({ cwd: template });
  const folder = join(template, "rules");

  const results = [];
  for (const file of readdirSync(folder).filter((name) => name.endsWith(".json"))) {
    const rule = JSON.parse(readFileSync(join(folder, file), "utf8"));
    const hits = async (example) => {
      const [result] = await eslint.lintText(example.code, { filePath: join(template, example.file) });
      const broken = result?.messages.find((m) => m.fatal);
      if (broken) throw new Error(`example does not parse: ${broken.message}`);
      return result?.messages.some((m) => m.ruleId === `factory/${rule.name}`) ?? false;
    };
    let problem = "";
    try {
      if (!(await hits(rule.bad))) problem = "it did not reject its bad example";
      for (const good of rule.good) if (await hits(good)) problem = `it rejected a good example (${good.file})`;
    } catch (error) {
      problem = error.message;
    }
    results.push({ name: rule.name, ok: !problem, problem });
  }
  return results;
}
