import type { Catalog } from "@/lib/api/contracts";
import { useCharacter } from "@/character/CharacterSession";
import { useBattle } from "./BattleProvider";

export function Entry({ data }: { data: Catalog }) {
  const character = useCharacter();
  const { session, pending, uncertain, error } = useBattle();

  async function enter() {
    const { stage } = character;
    if (stage.step !== "confirmed") return;
    if (uncertain && !window.confirm("A previous duel may exist. Start a separate duel with this champion?")) return;
    const result = await session.enter(stage.entry, stage.issued, data);
    if (result === "expired") character.invalidate();
  }

  return <>
    {error && <p role="alert">{error}</p>}
    <button className="play" type="button" disabled={!!pending}
      onKeyDown={e => { if (e.repeat) e.preventDefault(); }}
      onClick={event => { if (event.detail < 2) void enter(); }}>
      {pending ? "Entering…" : uncertain ? "Start separate duel" : "Enter Arena"}
    </button>
  </>;
}

export function ReleaseCharacter() {
  const character = useCharacter();
  const { session, pending } = useBattle();
  return <button className="small-button" type="button" disabled={!!pending} onClick={() => {
    if (window.confirm("Release this champion and create another?")) {
      session.leave();
      character.newIdentity();
    }
  }}>Create another character</button>;
}
