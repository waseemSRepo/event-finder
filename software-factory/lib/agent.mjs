import { spawn } from "node:child_process";

export function run(command, args, { cwd, input, env, timeout = 240_000 } = {}) {
  return new Promise((resolve) => {
    const child = spawn(command, args, { cwd, env: { ...process.env, ...env }, timeout });
    let stdout = "";
    let output = "";
    child.stdout.on("data", (chunk) => { stdout += chunk; output += chunk; });
    child.stderr.on("data", (chunk) => { output += chunk; });
    child.on("error", (error) => resolve({ ok: false, stdout, output: String(error) }));
    child.on("close", (code) => resolve({ ok: code === 0, stdout, output }));
    child.stdin.on("error", () => {});
    child.stdin.end(input ?? "");
  });
}

const TOOLS = {
  build: ["--permission-mode", "acceptEdits", "--allowedTools", "Read,Glob,Grep,Edit,Write,Bash(npm run check),Bash(npm run e2e),Bash(rm src/*),Bash(rm tests/*)"],
  read: ["--tools", "Read,Glob,Grep", "--allowedTools", "Read,Glob,Grep"],
};

/** Asks Claude Code for one job. Returns { text, data, session, cost }. */
export async function askAgent({ stage, prompt, cwd, access, schema, session, attempt = 1 }) {
  const args = ["-p", "--output-format", "json", ...TOOLS[access]];
  if (schema) args.push("--json-schema", JSON.stringify(schema));
  if (session) args.push("--resume", session);
  if (process.env.FACTORY_MODEL) args.push("--model", process.env.FACTORY_MODEL);

  const script = process.env.FACTORY_AGENT;
  const result = await run(script ? process.execPath : "claude", script ? [script] : args, {
    cwd, input: prompt, timeout: 1_200_000,
    env: { FACTORY_STAGE: stage, FACTORY_ATTEMPT: String(attempt) },
  });

  let reply;
  try {
    reply = JSON.parse(result.stdout);
  } catch {
    throw new Error(`The agent gave no usable answer during ${stage}:\n${result.output.slice(-1500)}`);
  }
  if (reply.is_error) throw new Error(`The agent failed during ${stage}: ${reply.result ?? reply.subtype}`);
  if (schema && !reply.structured_output) throw new Error(`The agent returned no structured answer during ${stage}.`);
  return { text: reply.result ?? "", data: reply.structured_output, session: reply.session_id, cost: reply.total_cost_usd ?? 0 };
}
