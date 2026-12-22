import { DatabaseSync } from "node:sqlite";
import type { Example } from "../shared/types.ts";

export function openDb(path: string) {
  const db = new DatabaseSync(path);
  db.exec("CREATE TABLE IF NOT EXISTS examples (id INTEGER PRIMARY KEY, name TEXT NOT NULL)");
  return {
    listExamples: () => db.prepare("SELECT id, name FROM examples ORDER BY id").all() as Example[],
    addExample: (name: string) =>
      db.prepare("INSERT INTO examples (name) VALUES (?) RETURNING id, name").get(name) as Example,
  };
}

export type Db = ReturnType<typeof openDb>;
