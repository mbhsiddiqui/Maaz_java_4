import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Catalog } from "@/lib/api/contracts";
import { useCharacter } from "./CharacterSession";
import { initialDraft, normalizeName, nameLimit, type Draft } from "./creation";
import { Attributes, Equipment, Lineage } from "./Choices";
import { palettes } from "./appearance";
import { Emblem } from "./Emblems";
import Preview from "./Preview";

export default function Creator({ data }: { data: Catalog }) {
  const session = useCharacter();
  const { stage, locked, error, reusable } = session;
  const [invalid, setInvalid] = useState(false);
  const nameField = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const previous = useRef(stage.step);
  const pending = stage.step === "pending";
  const confirmed = stage.step === "confirmed";
  const sheet = "issued" in stage ? stage.issued.sheet : undefined;
  const draft = session.draft ?? initialDraft(data);
  // Never derive the review from editable fields.
  const outfit = sheet ? { ...sheet.loadout, cosmetic: sheet.cosmetic } : draft;
  const species = data.species.find(s => s.id === outfit.species)!;
  const weapon = data.weapons.find(w => w.id === outfit.weapon)!;
  const armour = data.armour.find(a => a.id === outfit.armour)!;
  const palette = palettes[outfit.cosmetic].name;

  useEffect(() => {
    if (previous.current !== stage.step) {
      if (stage.step === "review" || stage.step === "confirmed") {
        heading.current?.focus({ preventScroll: true });
        window.scrollTo({ top: 0, behavior: "instant" });
      }
      if (stage.step === "edit" && previous.current !== "pending") nameField.current?.focus();
      previous.current = stage.step;
    }
  }, [stage.step]);

  function change(patch: Partial<Draft>) {
    if (patch.name !== undefined) setInvalid(false);
    session.edit({ ...draft, ...patch });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (pending || sheet) return;
    if (!normalizeName(draft.name)) {
      setInvalid(true);
      nameField.current?.focus();
      return;
    }
    void session.generate(draft, data);
  }

  return <form className={sheet ? "workshop reviewing" : "workshop"} onSubmit={submit} noValidate>
    <Preview outfit={outfit} description={[species.name, palette, weapon.name, armour.name].join(" · ")} />
    {sheet ? <>
      <section className="folio identity">
        <h2 tabIndex={-1} ref={heading}>{confirmed ? "Character confirmed" : "Review character"}</h2>
        <p className="hero-name" dir="auto">{sheet.name}</p>
        <dl>
          <div><dt>Species</dt><dd>{species.name}</dd></div>
          <div><dt>Palette</dt><dd>{palette}</dd></div>
        </dl>
        <Attributes species={species} sheet={sheet}/>
      </section>
      <section className="folio equipment">
        <h2>Equipment</h2>
        <div className="review-item"><Emblem id={weapon.id}/><span>{weapon.name}</span></div>
        <div className="review-item"><Emblem id={armour.id}/><span>{armour.name}</span></div>
        <p>{confirmed ? "Your champion is ready. Arena entry is in development for F05. No duel has started."
          : "Confirm this champion to keep the displayed attributes for arena entry."}</p>
        <p className="hint">This character stays in this tab until you reload or the server session expires.</p>
      </section>
      <div className="commitment" key="review">
        {confirmed ? <button className="small-button" type="button"
          onClick={() => { if (window.confirm("Release this champion and create another?")) session.newIdentity(); }}>
          Create another character</button> : <>
          <button type="button" className="play" onClick={session.confirm}>Confirm character</button>
          <button className="revise" type="button" onClick={session.revise}>Change loadout</button>
        </>}
      </div>
    </> : <>
      <fieldset className="folio identity" disabled={pending} aria-label="Identity">
        <div>
          <label className="field-title" htmlFor="hero">Character name</label>
          <input id="hero" type="text" dir="auto" placeholder="Enter your name" autoComplete="off"
            ref={nameField} value={draft.name} onChange={event => change({ name: event.target.value })}
            required readOnly={locked} aria-invalid={invalid} aria-describedby="name-info" />
          {invalid ? <p id="name-info" role="alert">Use 1–{nameLimit} characters without control characters or line breaks.</p>
            : <p className="hint" id="name-info">{locked ? "Name and palette are locked to this champion."
              : "1–24 characters. Generating locks your name and palette."}</p>}
        </div>
        <Lineage data={data} draft={draft} change={change} locked={locked} />
        <Attributes species={species}/>
      </fieldset>
      <fieldset className="folio equipment" disabled={pending} aria-label="Equipment">
        <Equipment data={data} draft={draft} change={change}/>
      </fieldset>
      <div className="commitment" key="edit">
        {error && <p role="alert">{error}</p>}
        <button className="play" type="submit" disabled={pending}>
          {pending ? "Generating…" : reusable ? "Review character" : "Generate attributes"}
        </button>
      </div>
    </>}
  </form>;
}
