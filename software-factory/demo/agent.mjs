// Plays Claude's part in `npm run demo`, so the factory can be shown without waiting for a model.
import { readFileSync, rmSync, writeFileSync } from "node:fs";

const { FACTORY_STAGE: stage, FACTORY_ATTEMPT: attempt } = process.env;
const edit = (file, change) => writeFileSync(file, change(readFileSync(file, "utf8")));

const screen = (load) => `import { useState } from "react";
${load}
export function IdeaBoard() {
  const { data, error, reload } = useLoad(listIdeas);
  const [title, setTitle] = useState("");
  const [saveError, setSaveError] = useState<string | null>(null);

  async function act(action: () => Promise<unknown>) {
    try {
      await action();
      setSaveError(null);
      await reload();
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : "Could not save");
    }
  }

  return (
    <main>
      <h1>Idea board</h1>
      <form action={() => act(async () => { await addIdea(title); setTitle(""); })}>
        <input aria-label="Your idea" placeholder="Your idea" value={title} onChange={(event) => setTitle(event.target.value)} />
        <button>Post idea</button>
      </form>
      {(saveError ?? error) && <p role="alert">{saveError ?? error}</p>}
      <ul>
        {data?.map((idea) => (
          <li key={idea.id}>
            {idea.title}
            <button aria-label={\`Vote for \${idea.title}\`} onClick={() => act(() => voteFor(idea.id))}>▲ {idea.votes}</button>
          </li>
        ))}
      </ul>
    </main>
  );
}
`;

const stages = {
  plan: () => ({
    title: "Idea board",
    summary: "Hackathon teams post ideas and vote for the ones they want to build.",
    features: [{ title: "Post and vote", steps: [
      "Post an idea and see it on the board with 0 votes",
      "Vote for an idea and see its count go up by one",
      "See the idea with the most votes at the top",
    ] }],
    later: ["Accounts", "Comments"],
  }),

  build() {
    if (attempt !== "1") {
      writeFileSync("src/ui/IdeaBoard.tsx", screen(`import { addIdea, listIdeas, voteFor } from "./api.ts";\nimport { useLoad } from "./useLoad.ts";\n`));
      return;
    }
    for (const file of ["src/ui/ExampleScreen.tsx", "tests/e2e/example.spec.ts", "tests/unit/example.test.ts"]) rmSync(file);
    writeFileSync("src/shared/types.ts", "export type Idea = { id: number; title: string; votes: number };\n");
    edit("src/ui/main.tsx", (code) => code.replaceAll("ExampleScreen", "IdeaBoard"));
    edit("index.html", (code) => code.replace("<title>Factory app", "<title>Idea board"));
    edit("src/ui/api.ts", (code) => code.replace("{ Example }", "{ Idea }").replace(/export const listExamples[\s\S]*/, `export const listIdeas = () => request<Idea[]>("/api/ideas");
export const addIdea = (title: string) => post<Idea>("/api/ideas", { title });
export const voteFor = (id: number) => post<Idea>(\`/api/ideas/\${id}/votes\`);
`));
    writeFileSync("src/server/db.ts", `import { DatabaseSync } from "node:sqlite";
import type { Idea } from "../shared/types.ts";

export function openDb(path: string) {
  const db = new DatabaseSync(path);
  db.exec("CREATE TABLE IF NOT EXISTS ideas (id INTEGER PRIMARY KEY, title TEXT NOT NULL, votes INTEGER NOT NULL DEFAULT 0)");
  return {
    listIdeas: () => db.prepare("SELECT id, title, votes FROM ideas ORDER BY votes DESC, id").all() as Idea[],
    addIdea: (title: string) =>
      db.prepare("INSERT INTO ideas (title) VALUES (?) RETURNING id, title, votes").get(title) as Idea,
    vote: (id: number) =>
      db.prepare("UPDATE ideas SET votes = votes + 1 WHERE id = ? RETURNING id, title, votes").get(id) as Idea | undefined,
  };
}

export type Db = ReturnType<typeof openDb>;
`);
    writeFileSync("src/server/app.ts", `import { Hono } from "hono";
import type { Db } from "./db.ts";

export function createApp(db: Db) {
  const app = new Hono();
  app.get("/api/ideas", (c) => c.json(db.listIdeas()));
  app.post("/api/ideas", async (c) => {
    const body = (await c.req.json()) as { title?: unknown };
    if (typeof body.title !== "string" || !body.title.trim()) return c.text("Write your idea first", 400);
    return c.json(db.addIdea(body.title.trim()), 201);
  });
  app.post("/api/ideas/:id/votes", (c) => {
    const idea = db.vote(Number(c.req.param("id")));
    return idea ? c.json(idea) : c.text("That idea is gone", 404);
  });
  return app;
}
`);
    writeFileSync("tests/unit/ideas.test.ts", `import { expect, test } from "vitest";
import { createApp } from "../../src/server/app.ts";
import { openDb } from "../../src/server/db.ts";

test("voting for a missing idea is a 404", async () => {
  const response = await createApp(openDb(":memory:")).request("/api/ideas/9/votes", { method: "POST" });
  expect(response.status).toBe(404);
});
`);
    writeFileSync("tests/e2e/ideas.spec.ts", `import type { Page } from "@playwright/test";
import { expect, test } from "./app.ts";

async function post(page: Page, title: string) {
  await page.getByLabel("Your idea").fill(title);
  await page.getByRole("button", { name: "Post idea" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: title })).toBeVisible();
}

test("[F1.1] post an idea and see it with 0 votes", async ({ page }) => {
  await page.goto("/");
  await post(page, "Software factory");
  await expect(page.getByRole("listitem")).toHaveText(["Software factory▲ 0"]);
});

test("[F1.2] vote and see the count go up by one", async ({ page }) => {
  await page.goto("/");
  await post(page, "Software factory");
  await page.getByRole("button", { name: "Vote for Software factory" }).click();
  await expect(page.getByRole("listitem")).toHaveText(["Software factory▲ 1"]);
});

test("[F1.3] the most voted idea is at the top", async ({ page }) => {
  await page.goto("/");
  await post(page, "Recipe finder");
  await post(page, "Software factory");
  await page.getByRole("button", { name: "Vote for Software factory" }).click();
  await expect(page.getByRole("listitem")).toHaveText(["Software factory▲ 1", "Recipe finder▲ 0"]);
});
`);
    // The mistake the factory should catch: fetching straight from a screen.
    writeFileSync("src/ui/IdeaBoard.tsx", screen(`import type { Idea } from "../shared/types.ts";
import { addIdea, voteFor } from "./api.ts";
import { useLoad } from "./useLoad.ts";

const listIdeas = async () => (await (await fetch("/api/ideas")).json()) as Idea[];
`));
  },

  sabotage: () => ({ sabotages: [
    { file: "src/server/db.ts", find: "votes + 1", replace: "votes + 2", why: "Every vote would count twice." },
    { file: "src/server/db.ts", find: "ORDER BY votes DESC, id", replace: "ORDER BY id", why: "The winning idea would no longer be at the top." },
    { file: "src/server/app.ts", find: " || !body.title.trim()", replace: "", why: "People could post blank ideas." },
  ] }),

  strengthen() {
    edit("tests/unit/ideas.test.ts", (code) => `${code}
test("a blank idea is rejected", async () => {
  const response = await createApp(openDb(":memory:")).request("/api/ideas", { method: "POST", body: JSON.stringify({ title: "  " }) });
  expect(response.status).toBe(400);
});
`);
  },
};

console.log(JSON.stringify({ result: "Done", session_id: "demo", total_cost_usd: 0, structured_output: stages[stage]() }));
