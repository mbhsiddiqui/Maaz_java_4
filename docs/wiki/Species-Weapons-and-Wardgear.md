# Species Weapons and Wardgear

Java rolls health, strength and dexterity in order. Both endpoints count. Health sets starting endurance, strength contributes to damage and dexterity improves hit odds.

| Species | Health | Strength | Dexterity |
|---|---:|---:|---:|
| Human | 80–279 | 75–174 | 50–99 |
| Orc | 80–279 | 75–224 | 50–149 |
| Elf | 80–179 | 75–174 | 200–299 |

| Weapon | Base damage | Dexterity rating | Base threshold | Roll | Strength divisor | Bonus |
|---|---:|---:|---:|---:|---:|---:|
| Aetherblade | 50 | 10 | 50 | 1–100 | 12 | 0–4 |
| Stormlance | 75 | 15 | 54 | 1–97 | 10 | 0–14 |
| Earthcleaver | 140 | 25 | 59 | 1–94 | 8 | 0–19 |

| Wardgear | Protection | Dexterity rating | Wear after damage reduction |
|---|---:|---:|---|
| Windwoven | 50 | 10 | Every attempt loses 1 plus reduced damage divided by 10, truncated |
| Runemail | 75 | 20 | Lose 5–14 at 50 or more damage |
| Aetherplate | 100 | 30 | Lose 9–28 at 75 or more damage |

Both fighters can draw the same gear. Each tracks its own wear. See [combat mechanics](Combat-Mechanics.md) for the calculation.

[Wiki home](Home.md)
