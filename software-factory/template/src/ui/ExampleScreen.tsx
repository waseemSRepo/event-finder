import { useState } from "react";
import { addExample, listExamples } from "./api.ts";
import { useLoad } from "./useLoad.ts";

export function ExampleScreen() {
  const { data, error, reload } = useLoad(listExamples);
  const [name, setName] = useState("");
  const [saveError, setSaveError] = useState<string | null>(null);

  async function save() {
    try {
      await addExample(name);
      setName("");
      setSaveError(null);
      await reload();
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : "Could not save");
    }
  }

  return (
    <main>
      <h1>Examples</h1>
      <form action={save}>
        <input aria-label="Name" value={name} onChange={(event) => setName(event.target.value)} />
        <button>Add</button>
      </form>
      {(saveError ?? error) && <p role="alert">{saveError ?? error}</p>}
      <ul>{data?.map((item) => <li key={item.id}>{item.name}</li>)}</ul>
    </main>
  );
}
