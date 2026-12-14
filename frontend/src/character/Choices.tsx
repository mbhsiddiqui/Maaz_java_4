import { playEffect } from "@/settings/soundscape";
import type { Catalog } from "@/lib/api/contracts";
import { palettes } from "./appearance";
import { Emblem, Portrait } from "./Emblems";
import type { Draft, Sheet } from "./creation";

type Selection = {
  data: Catalog;
  draft: Draft;
  change: (patch: Partial<Draft>) => void;
};

const traits = {
  HUMAN: "Humans share the Orc health range and the Elf strength range.",
  ORC: "Orcs have the highest potential strength of the three species.",
  ELF: "Elves have the highest dexterity range and a lower health ceiling.",
};

export function Lineage({ data, draft, change, locked }: Selection & { locked: boolean }) {
  return <>
    <fieldset>
      <legend>Species</legend>
      <div className="triptych">
        {data.species.map(item => <label key={item.id}>
          <input type="radio" name="species" aria-label={item.name} value={item.id} checked={draft.species === item.id}
            onChange={() => change({ species: item.id })} />
          <Portrait species={item.id} />
          {item.name}
        </label>)}
      </div>
      <p className="hint">{traits[draft.species]}</p>
    </fieldset>
    <fieldset disabled={locked}>
      <legend>Palette</legend>
      <div className="triptych tones">
        {data.cosmetics.map(id => <label key={id}>
          <input type="radio" name="palette" aria-label={palettes[id].name} value={id} checked={draft.cosmetic === id}
            onChange={() => change({ cosmetic: id })} />
          <span style={{ background: palettes[id].cloth, borderColor: palettes[id].accent }} />
          {palettes[id].name}
        </label>)}
      </div>
    </fieldset>
  </>;
}

export function Equipment({ data, draft, change }: Selection) {
  const weapon = data.weapons.find(w => w.id === draft.weapon)!;
  const armour = data.armour.find(a => a.id === draft.armour)!;
  return <>
    <fieldset>
      <legend>Weapon</legend>
      <div className="gear">
        {data.weapons.map(item => <label key={item.id}>
          <input type="radio" name="weapon" aria-label={item.name} aria-describedby={item.id} value={item.id} checked={draft.weapon === item.id}
            onChange={() => { change({ weapon: item.id }); playEffect("equip"); }} />
          <Emblem id={item.id}/><span>{item.name}</span><small id={item.id}>{item.baseDamage} base damage</small>
        </label>)}
      </div>
      <p className="hint">Hit roll 1–{weapon.maxHitRoll} · Base threshold {weapon.baseHitThreshold}<br/>
        Dexterity rating {weapon.dexterityRating}</p>
    </fieldset>
    <fieldset>
      <legend>Wardgear</legend>
      <div className="gear">
        {data.armour.map(item => <label key={item.id}>
          <input type="radio" name="armour" aria-label={item.name} aria-describedby={item.id} value={item.id} checked={draft.armour === item.id}
            onChange={() => { change({ armour: item.id }); playEffect("equip", -450); }} />
          <Emblem id={item.id}/><span>{item.name.replace(/ Armour$/, "")}</span>
          <small id={item.id}>{item.initialProtection} protection</small>
        </label>)}
      </div>
      <p className="hint">Dexterity rating {armour.dexterityRating} · Protection wears down during combat.</p>
    </fieldset>
    <details>
      <summary>How ratings work</summary>
      <p className="hint">A hit requires a roll at or above the adjusted threshold. Higher equipment ratings
        raise that threshold. They never spend dexterity. Protection starts at the amount shown.</p>
    </details>
  </>;
}

export function Attributes({ species, sheet }: { species: Catalog["species"][number]; sheet?: Sheet }) {
  return <section aria-label="Attributes" className="attributes">
    <h2>{sheet ? "Attributes" : "Attribute ranges"}</h2>
    <dl>
      {(["maxHealth", "strength", "dexterity"] as const).map((key, index) =>
        <div key={key}>
          <dt>{["Health", "Strength", "Dexterity"][index]}</dt>
          <dd>{sheet ? sheet.attributes[key] : `${species[key].min}–${species[key].max}`}</dd>
        </div>)}
    </dl>
  </section>;
}
