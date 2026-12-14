import type { Beat, Cue } from "../battle/presentation.ts";

export function effectFor(cue: Cue, { event, weapon }: Beat) {
  switch (cue) {
    case "prepare": return "step";
    case "signature": return { AETHERBLADE: "sparkle", STORMLANCE: "bolt", EARTHCLEAVER: "rumble" }[weapon];
    case "swing": return weapon;
    case "impact": case "miss": return cue;
    // F07 animates both fighters on every knockout.
    case "victory": return event.winner === "PLAYER" ? cue : null;
    case "defeat": return event.winner === "ENEMY" ? cue : null;
  }
}

export function makeEffects() {
  const rate = 24000;
  const bank = new Map<string, AudioBuffer>();
  function sample(name: string, seconds: number) {
    const buffer = new AudioBuffer({ length: Math.ceil(seconds * rate), sampleRate: rate });
    bank.set(name, buffer);
    const data = buffer.getChannelData(0);
    // Exponential pitch sweeps. Noise uses a moving low-pass cutoff.
    return (start: number, duration: number, from: number, to: number, gain: number, noise = false, rise = .003) => {
      let phase = 0, filtered = 0;
      const offset = Math.round(start * rate);
      for (let i = 0; i < duration * rate && offset + i < data.length; i++) {
        const t = i / rate;
        const step = 2 * Math.PI * from * (to / from) ** (t / duration) / rate;
        phase += step;
        filtered += Math.min(1, step) * (Math.random() * 2 - 1 - filtered);
        const envelope = Math.min(1, t / rise) * Math.exp(-5 * Math.max(0, t - rise) / duration);
        data[offset + i] += gain * envelope * (noise ? filtered : Math.sin(phase));
      }
    };
  }
  const step = sample("step", .16);
  step(0,.13,140,55,.32);
  step(.01,.15,1700,400,.36,true);
  const equip = sample("equip", .35);
  equip(0,.1,3800,400,.65,true);
  equip(.05,.3,880,880,.23);
  equip(.05,.23,1318,1318,.19);
  const blade = sample("AETHERBLADE", .35);
  blade(0,.21,4500,500,.74,true,.085);
  blade(.065,.28,1890,1550,.17);
  const lance = sample("STORMLANCE", .25);
  lance(0,.21,400,5200,.58,true,.09);
  lance(.01,.18,490,1540,.24,false,.08);
  const axe = sample("EARTHCLEAVER", .32);
  axe(0,.31,1400,160,.94,true,.11);
  axe(0,.31,164,48,.51,false,.1);
  const hit = sample("impact", .48);
  hit(0,.32,195,47,.64);
  hit(0,.16,6500,240,.62,true);
  hit(.005,.46,740,721,.24);
  hit(.005,.31,1960,1940,.15);
  sample("miss", .32)(0,.31,3100,190,.58,true,.036);
  const bolt = sample("bolt", .4);
  for (const at of [0,.06,.09,.17]) bolt(at,.21,6000,190,.55,true);
  const stones = sample("rumble", .48);
  stones(0,.47,50,103,.45,false,.18);
  for (const at of [0,.09,.13,.22]) stones(at,.19,890,210,.65,true);
  for (const [name, notes] of Object.entries({
    sparkle: [880,1318,1760], start: [147,220,294], victory: [294,370,440,587], defeat: [294,220,175,147],
  })) {
    const spacing = name === "sparkle" ? .055 : name === "start" ? .11 : .24;
    const tail = spacing * 6;
    const bell = sample(name, notes.length * spacing + tail);
    notes.forEach((hz, i) => {
      bell(i * spacing,tail,hz,hz,.31,false,.018);
      bell(i * spacing,tail,hz*2.003,hz*2,.12);
      bell(i * spacing,tail,hz/2,hz/2,.16);
    });
  }
  return bank;
}
