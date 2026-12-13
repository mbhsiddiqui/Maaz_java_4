"use client";

import { useRouter } from "next/navigation";
import { useBattle } from "@/battle/BattleProvider";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ApiError, createClient } from "@/lib/api/client";
import type { Catalog as CatalogData } from "@/lib/api/contracts";
import { roster } from "@/character/creation";
import Creator from "@/character/Creator";

const api = createClient();

export default function Catalog() {
  const { duel } = useBattle();
  const router = useRouter();
  useEffect(() => {
    if (duel) router.replace("/arena");
  }, [duel, router]);
  if (duel) return <Link className="small-button" href="/arena">Resume duel</Link>;
  return <Roster/>;
}

function Roster() {
  const { uncertain, pending } = useBattle();
  const [attempt, retry] = useState(0);
  const [result, show] = useState<{ error: string } | { data: CatalogData } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      let stage = "Connection";
      try {
        await api.health(signal);
        stage = "Catalog";
        const data = roster.parse(await api.catalog(signal));
        if (!signal.aborted) show({ data });
      } catch (error) {
        if (!signal.aborted) show({ error: stage + " failed. " +
          (error instanceof ApiError && ["TIMEOUT", "OFFLINE"].includes(error.code)
            ? error.message : "Could not load the arena roster. Try again.") });
      }
    }
    void load();
    return () => controller.abort();
  }, [attempt]);

  const data = result && "data" in result ? result.data : null;
  return <>
    <header className="creator-bar">
      <Link href="/"><span aria-hidden="true">‹ </span>Return to menu</Link>
      <h1>Character creation</h1>
      <div role={data ? "status" : undefined} className="connection">{data && <>
        {pending ? "Connecting…" : uncertain ? "Check connection" : "Arena online"}<span className="sr-only"> · {data.species.map(s => s.name).join(" · ")}</span>
      </>}</div>
    </header>
    {data ? <Creator data={data} /> : <div className="panel text-center">
      <p role="status">{result && "error" in result ? result.error : "Checking the arena catalog…"}</p>
      {result && <button className="small-button mt-4" onClick={() => { show(null); retry(n => n + 1); }}>Retry</button>}
    </div>}
  </>;
}
