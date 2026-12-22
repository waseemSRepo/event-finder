import { Hono } from "hono";
import type { Db } from "./db.ts";

export function createApp(db: Db) {
  const app = new Hono();
  app.get("/api/examples", (c) => c.json(db.listExamples()));
  app.post("/api/examples", async (c) => {
    const body = (await c.req.json()) as { name?: unknown };
    if (typeof body.name !== "string" || !body.name.trim()) return c.text("Name is required", 400);
    return c.json(db.addExample(body.name.trim()), 201);
  });
  return app;
}
