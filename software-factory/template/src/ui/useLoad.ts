import { useCallback, useEffect, useState } from "react";

type Loaded<T> = { data: T | null; error: string | null; reload: () => Promise<void> };

/** Pass a stable function, such as one exported from api.ts. */
export function useLoad<T>(load: () => Promise<T>): Loaded<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    try {
      setData(await load());
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Something went wrong");
    }
  }, [load]);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { data, error, reload };
}
