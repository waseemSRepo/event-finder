import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { run } from "./agent.mjs";

const IGNORED = new Set(["node_modules", ".git", "dist", "test-results", "data.sqlite", ".DS_Store"]);
const agentMayEdit = (path) =>
  path === "index.html" || (/^(src|tests)\//.test(path) && path !== "tests/e2e/app.ts");

function listFiles(root, folder = "") {
  return readdirSync(join(root, folder), { withFileTypes: true }).flatMap((entry) => {
    if (IGNORED.has(entry.name)) return [];
    const path = folder ? `${folder}/${entry.name}` : entry.name;
    return entry.isDirectory() ? listFiles(root, path) : [path];
  });
}

/** Fingerprints every file the agent must not touch. Kept outside the app. */
export function fingerprint(app) {
  return Object.fromEntries(
    listFiles(app)
      .filter((path) => !agentMayEdit(path))
      .map((path) => [path, createHash("sha256").update(readFileSync(join(app, path))).digest("hex")]),
  );
}

function guardGate(app, locked) {
  const now = fingerprint(app);
  const changed = [...new Set([...Object.keys(locked), ...Object.keys(now)])].filter((path) => locked[path] !== now[path]);
  const problems = changed.map((path) => `${path}: this file is locked. Undo your change (or delete the file if you added it).`);
  for (const path of listFiles(app)) {
    if (/^(src|tests)\/.*\.([cm]js|jsx?|[cm]ts)$/.test(path)) problems.push(`${path}: use .ts or .tsx so types and lint cover it.`);
    if (/^(src|tests)\/.*example/i.test(path)) problems.push(`${path}: delete the example files once your feature follows their pattern.`);
  }
  return { ok: problems.length === 0, output: problems.join("\n") };
}

/** Browser test results, read from Playwright's own report. */
function readTests(app) {
  const file = join(app, "test-results/results.json");
  if (!existsSync(file)) return [];
  const collect = (suite) => [...(suite.specs ?? []), ...(suite.suites ?? []).flatMap(collect)];
  return JSON.parse(readFileSync(file, "utf8")).suites.flatMap(collect).map((spec) => {
    const last = spec.tests[0]?.results.at(-1);
    return {
      title: spec.title,
      passed: spec.tests.length > 0 && spec.tests.every((t) => t.results.at(-1)?.status === "passed"),
      screenshot: last?.attachments.find((a) => a.name === "screenshot")?.path,
    };
  });
}

/** Runs the checks in order, stopping at the first failure. */
export async function runGates(app, { locked, steps }) {
  const gates = [];
  const add = (name, result) => {
    gates.push({ name, ok: result.ok, output: result.ok ? "" : result.output.slice(-5000) });
    return result.ok;
  };
  if (!add("Locked files and folders", guardGate(app, locked))) return { ok: false, gates, tests: [] };
  if (!add("Types, lint, unit tests", await run("npm", ["run", "check"], { cwd: app }))) return { ok: false, gates, tests: [] };

  rmSync(join(app, "test-results"), { recursive: true, force: true });
  const e2e = await run("npm", ["run", "e2e"], { cwd: app });
  const tests = readTests(app);
  if (!add("Browser tests", e2e)) return { ok: false, gates, tests };

  const missing = steps.filter((step) => !tests.some((t) => t.passed && t.title.startsWith(`[${step.id}]`)));
  const ok = add("Every spec step proven", {
    ok: missing.length === 0,
    output: missing.map((s) => `No passing browser test starts with "[${s.id}]" (${s.text})`).join("\n"),
  });
  return { ok, gates, tests };
}

/** True if any check notices the sabotage. */
export async function checksCatchIt(app) {
  if (!(await run("npm", ["run", "check"], { cwd: app })).ok) return true;
  return !(await run("npm", ["run", "e2e"], { cwd: app })).ok;
}
