import { expect, test } from "vitest";
import { createApp } from "../../src/server/app.ts";
import { openDb } from "../../src/server/db.ts";

test("rejects a blank name", async () => {
  const app = createApp(openDb(":memory:"));
  const response = await app.request("/api/examples", { method: "POST", body: JSON.stringify({ name: " " }) });
  expect(response.status).toBe(400);
});
