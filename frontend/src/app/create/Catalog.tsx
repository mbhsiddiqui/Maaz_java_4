"use client";

import { useEffect, useState } from "react";
import { ApiError, createClient } from "@/lib/api/client";

const api = createClient();

export default function Catalog() {
  const [attempt, retry] = useState(0);
  const [result, show] = useState<{ error?: string; species?: string } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      let stage = "Connection";
      try {
        await api.health(signal);
        stage = "Catalog";
        const data = await api.catalog(signal);
        if (!signal.aborted) show({ species: data.species.map(s => s.name).join(" · ") });
      } catch (error) {
        if (!signal.aborted) show({ error: stage + " failed. " +
          (error instanceof ApiError ? error.message : "Try again.") });
      }
    }
    void load();
    return () => controller.abort();
  }, [attempt]);

  return <div className="catalog my-7" role="status">
    {!result && "Checking the arena catalog…"}
    {result?.species && <><p>Arena online</p><p>{result.species}</p></>}
    {result?.error && <><p>{result.error}</p>
      <button className="underline" onClick={() => { show(null); retry(n => n + 1); }}>Retry</button>
    </>}
  </div>;
}
