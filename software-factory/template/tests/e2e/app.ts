// Gives every test its own server and empty database.
import { spawn } from "node:child_process";
import { test as base } from "@playwright/test";

export { expect } from "@playwright/test";

export const test = base.extend({
  baseURL: async ({}, use) => {
    const server = spawn(process.execPath, ["src/server/main.ts"], {
      env: { ...process.env, PORT: "0", DB_PATH: ":memory:" },
    });
    let log = "";
    const url = await new Promise<string>((resolve, reject) => {
      const read = (chunk: Buffer) => {
        log += chunk.toString();
        const match = /http:\/\/localhost:\d+/.exec(log);
        if (match) resolve(match[0]);
      };
      server.stdout.on("data", read);
      server.stderr.on("data", read);
      server.on("exit", () => reject(new Error(`The server did not start:\n${log}`)));
    });
    await use(url);
    server.kill();
  },
});
