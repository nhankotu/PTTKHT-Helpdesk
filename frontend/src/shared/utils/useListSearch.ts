import { useSearchParams } from "react-router-dom";

export function useListSearch() {
  const [params, setParams] = useSearchParams();
  return {
    choice: <T extends string>(
      key: string,
      choices: readonly T[],
      fallback: T,
    ): T => {
      const value = params.get(key);
      return choices.includes(value as T) ? (value as T) : fallback;
    },
    page: (key = "page") => {
      const value = Number(params.get(key));
      return Number.isSafeInteger(value) && value > 0 ? value : 0;
    },
    update: (values: Record<string, string | number | undefined>) => {
      const next = new URLSearchParams(params);
      for (const [key, value] of Object.entries(values)) {
        if (value === undefined || value === "" || value === 0)
          next.delete(key);
        else next.set(key, String(value));
      }
      setParams(next, { replace: true });
    },
  };
}
