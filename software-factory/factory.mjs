#!/usr/bin/env node
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import { askAgent, run } from "./lib/agent.mjs";
import { checksCatchIt, fingerprint, runGates } from "./lib/gates.mjs";
import { renderReport } from "./lib/report.mjs";
import { proveRules } from "./lib/rules.mjs";

const HOME = import.meta.dirname;
const TEMPLATE = join(HOME, "template");
const MAX_ATTEMPTS = 3;
const text = { type: "string" };
const object = (properties) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
const list = (items) => ({ type: "array", items });

const say = (message) => console.log(message);
const paths = (name) => ({ app: join(HOME, "apps", name), run: join(HOME, "runs", name) });

function load(name) {
  const file = join(paths(name).run, "state.json");
  if (!existsSync(file)) throw new Error(`No app called "${name}". Start with: node factory.mjs new ${name} "your idea"`);
  return JSON.parse(readFileSync(file, "utf8"));
}

function save(name, state) {
  writeFileSync(join(paths(name).run, "state.json"), JSON.stringify(state, null, 2));
  writeFileSync(join(paths(name).run, "report.html"), renderReport(state));
}

async function git(app, ...args) {
  const result = await run("git", ["-c", "user.name=Factory", "-c", "user.email=factory@localhost", ...args], { cwd: app });
  if (!result.ok) throw new Error(`git ${args[0]} failed:\n${result.output}`);
}

const specText = (state) => `# ${state.title}

${state.summary}
${state.features.map((f) => `\n## ${f.id} ${f.title}\n${f.steps.map((s) => `- [${s.id}] ${s.text}`).join("\n")}`).join("\n")}

## Later, not now
${state.later.map((item) => `- ${item}`).join("\n")}
`;

async function plan(name, idea) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name ?? "") || !idea) throw new Error('Usage: node factory.mjs new my-app "one or two sentences about the app"');
  const { app, run: runDir } = paths(name);
  if (existsSync(app)) throw new Error(`apps/${name} already exists. Pick another name.`);
  if (!existsSync(join(TEMPLATE, "node_modules"))) throw new Error("Run npm run setup first.");

  say("Planning: turning the idea into steps a browser test can prove...");
  const { data } = await askAgent({
    stage: "plan", cwd: TEMPLATE, access: "read",
    schema: object({ title: text, summary: text, features: list(object({ title: text, steps: list(text) })), later: list(text) }),
    prompt: `Plan the smallest version of this app that is worth demoing:

${idea}

It will be built with the React, Hono and SQLite template in this folder, with no other dependencies, accounts or outside services.
Give 1 feature, or 2 if one can't show the idea, with 2 to 4 steps each. Write each step as something a user does and then sees, so a browser test can prove it. Put everything else under later.`,
  });

  const features = data.features.map((f, i) => ({
    id: `F${i + 1}`, title: f.title, done: false, steps: f.steps.map((step, j) => ({ id: `F${i + 1}.${j + 1}`, text: step })),
  }));
  if (!features.length || features.some((f) => !f.steps.length)) throw new Error("The plan has a feature with no steps. Try again with a clearer idea.");

  cpSync(TEMPLATE, app, { recursive: true, filter: (path) => !/[\\/](node_modules|dist|test-results)([\\/]|$)/.test(path.slice(TEMPLATE.length)) });
  symlinkSync(join(TEMPLATE, "node_modules"), join(app, "node_modules"), "junction");
  mkdirSync(runDir, { recursive: true });
  const state = {
    title: data.title, summary: data.summary, features, later: data.later, scripted: Boolean(process.env.FACTORY_AGENT),
    status: "planned", now: "", attempts: [], sabotage: [], proof: {}, locked: {}, error: "", cost: 0,
  };
  writeFileSync(join(app, "SPEC.md"), specText(state));
  writeFileSync(join(app, ".gitignore"), "node_modules\ndist\ntest-results\n*.sqlite\n");
  state.locked = fingerprint(app);
  await git(app, "init", "-q");
  await git(app, "add", "-A");
  await git(app, "commit", "-qm", "Start from the factory template");
  save(name, state);
  say(`\n${specText(state)}\nIf this is what you want, run: node factory.mjs build ${name}`);
}

/** Sends work back to the same agent session until every check passes. */
async function buildUntilPassing(name, state, { stage, title, prompt, steps }) {
  const { app, run: runDir } = paths(name);
  let session;
  let next = prompt;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    state.now = `${title}, attempt ${attempt}`;
    save(name, state);
    say(`${title}: agent working (attempt ${attempt} of ${MAX_ATTEMPTS})...`);
    const reply = await askAgent({ stage, prompt: next, cwd: app, access: "build", session, attempt });
    session = reply.session;
    state.cost += reply.cost;

    state.now = `${title}, checking`;
    save(name, state);
    const result = await runGates(app, { locked: state.locked, steps });
    state.attempts.push({ title, attempt, ok: result.ok, gates: result.gates });
    for (const gate of result.gates) say(`  ${gate.ok ? "PASS" : "FAIL"}  ${gate.name}`);
    if (result.ok) {
      for (const step of steps) {
        const shot = result.tests.find((t) => t.title.startsWith(`[${step.id}]`))?.screenshot;
        if (!shot) continue;
        cpSync(shot, join(runDir, `${step.id}.png`));
        state.proof[step.id] = `${step.id}.png`;
      }
      await git(app, "add", "-A");
      await git(app, "commit", "-qm", title, "--allow-empty");
      return;
    }
    const failed = result.gates.find((g) => !g.ok);
    next = `The factory's checks rejected your work at "${failed.name}". Fix the cause, then finish.\n\n${failed.output}`;
  }
  throw new Error(`"${title}" did not pass after ${MAX_ATTEMPTS} attempts. Run the build again to retry it.`);
}

/** Breaks a copy of the app one edit at a time and reports which breaks go unnoticed. */
async function trySabotage(name, sabotages) {
  const { app, run: runDir } = paths(name);
  const copy = join(runDir, "sabotage");
  rmSync(copy, { recursive: true, force: true });
  cpSync(app, copy, { recursive: true, filter: (path) => !/[\\/](node_modules|\.git|dist|test-results)([\\/]|$)/.test(path.slice(app.length)) });
  symlinkSync(join(TEMPLATE, "node_modules"), join(copy, "node_modules"), "junction");
  for (const item of sabotages) {
    const file = resolve(copy, item.file);
    const inside = file.startsWith(join(copy, "src") + sep) && existsSync(file);
    const original = inside ? readFileSync(file, "utf8") : "";
    if (!item.find || original.split(item.find).length !== 2) {
      item.valid = false;
      continue;
    }
    item.valid = true;
    writeFileSync(file, original.replace(item.find, () => item.replace));
    item.caught = await checksCatchIt(copy);
    writeFileSync(file, original);
    say(`  ${item.caught ? "CAUGHT" : "MISSED"}  ${item.why}`);
  }
  rmSync(copy, { recursive: true, force: true });
}

async function sabotage(name, state) {
  state.now = "sabotage";
  save(name, state);
  say("Sabotage: breaking the app on purpose to test the tests...");
  const { data } = await askAgent({
    stage: "sabotage", cwd: paths(name).app, access: "read",
    schema: object({ sabotages: list(object({ file: text, find: text, replace: text, why: text })) }),
    prompt: `You are John, a senior engineer who finds gaps. Read SPEC.md, src/ and tests/.
Propose the 4 small edits to files in src/ most likely to break something a user cares about while every existing test still passes.
Each edit replaces "find", which must appear exactly once in the file, with "replace". The code must still compile. In "why", say in one short sentence what the user would lose.`,
  });
  await trySabotage(name, data.sabotages);
  state.sabotage = data.sabotages.filter((s) => s.valid);
  if (!state.sabotage.length) throw new Error("None of the proposed sabotage could be applied, so the tests are unproven. Run the build again.");

  const missed = state.sabotage.filter((s) => !s.caught);
  if (!missed.length) return;
  await buildUntilPassing(name, state, {
    stage: "strengthen", title: "Strengthen the tests", steps: state.features.flatMap((f) => f.steps),
    prompt: `Each of these edits breaks the app, but no test notices. Add tests that fail when the edit is made. Don't change the edited lines in src/.\n\n${JSON.stringify(missed.map(({ file, find, replace, why }) => ({ file, find, replace, why })), null, 2)}`,
  });
  say("Sabotage: trying the missed ones again...");
  await trySabotage(name, missed);
  for (const item of missed) item.fixed = item.caught;
}

async function build(name) {
  const state = load(name);
  Object.assign(state, { status: "running", error: "" });
  say(`Live report: ${join(paths(name).run, "report.html")}\n`);
  try {
    for (const [index, feature] of state.features.entries()) {
      if (feature.done) continue;
      await buildUntilPassing(name, state, {
        stage: "build", title: `${feature.id} ${feature.title}`,
        steps: state.features.slice(0, index + 1).flatMap((f) => f.steps),
        prompt: `Build feature ${feature.id} from SPEC.md, and only that feature. Follow CLAUDE.md. Make it look good enough to demo.`,
      });
      feature.done = true;
      save(name, state);
    }
    await sabotage(name, state);
    state.status = state.sabotage.every((s) => s.caught) ? "done" : "gaps";
  } catch (error) {
    Object.assign(state, { status: "failed", error: error.message });
    process.exitCode = 1;
  }
  save(name, state);
  say(`\n${state.error || (state.status === "done" ? "Every check passed." : "Built, but some sabotage still goes unnoticed.")}`);
  say(`Report:  ${join(paths(name).run, "report.html")}\nTry it:  cd apps/${name} && npm start`);
}

async function prove() {
  const results = await proveRules(TEMPLATE);
  for (const r of results) say(`${r.ok ? "PROVEN" : "BROKEN"}  ${r.name}${r.problem ? `: ${r.problem}` : ""}`);
  if (results.some((r) => !r.ok)) process.exitCode = 1;
}

/** Turns a correction into a lint rule for every future app, and keeps it only if it proves itself. */
async function learn(correction) {
  if (!correction) throw new Error('Usage: node factory.mjs learn "Never X. Instead Y."');
  const example = object({ file: text, code: text });
  let feedback = "";
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    say(`Writing the rule (attempt ${attempt} of ${MAX_ATTEMPTS})...`);
    const { data: rule } = await askAgent({
      stage: "learn", cwd: TEMPLATE, access: "read", attempt,
      schema: object({ name: text, why: text, files: list(text), except: list(text), selectors: list(text), message: text, bad: example, good: list(example) }),
      prompt: `Turn this correction into a lint rule: "${correction}"
Read rules/*.json and follow their format. Selectors are ESLint AST selectors (esquery). The message says what is wrong, what to do instead and where to look. "bad" must break the rule. "good" must show the closest code that is still allowed. Use a new kebab-case name.${feedback}`,
    });
    const file = join(TEMPLATE, "rules", `${rule.name}.json`);
    if (!/^[a-z0-9-]+$/.test(rule.name) || existsSync(file)) {
      feedback = `\n\nThe name "${rule.name}" is invalid or taken.`;
      continue;
    }
    writeFileSync(file, JSON.stringify(rule, null, 2));
    // A fresh process each time, because Node caches the lint config along with its rules.
    const proof = await run(process.execPath, [join(HOME, "factory.mjs"), "prove"]);
    const check = proof.ok ? await run("npm", ["run", "check"], { cwd: TEMPLATE }) : null;
    if (check?.ok) return say(`PROVEN  ${rule.name}: every new app now enforces it.`);
    rmSync(file);
    const problem = check ? `it breaks the template itself:\n${check.output.slice(-1500)}` : proof.output.split("\n").filter((line) => !line.startsWith("PROVEN")).join("\n").trim();
    feedback = `\n\nYour last rule was rejected: ${problem}\n${JSON.stringify(rule)}`;
    say(`  Rejected: ${problem}`);
  }
  throw new Error("No version of the rule proved itself, so nothing was added.");
}

async function demo() {
  process.env.FACTORY_AGENT = join(HOME, "demo/agent.mjs");
  const { app, run: runDir } = paths("demo");
  for (const folder of [app, runDir]) rmSync(folder, { recursive: true, force: true });
  await plan("demo", "A board where hackathon teams post ideas and vote for them");
  await build("demo");
}

const [command, ...args] = process.argv.slice(2);
const commands = { new: plan, build, prove, learn, demo };
try {
  if (!commands[command]) throw new Error('Commands:\n  new <name> "<idea>"\n  build <name>\n  learn "Never X. Instead Y."\n  prove\n  demo');
  await commands[command](...args);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
