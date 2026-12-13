# Assignment 3 source audit

## Source inventory and provenance

The workspace copy matches the sibling `../Maaz_Java_3/` directory and `../Maaz_Java_3.zip` byte-for-byte. Each contains the same 16 Java sources and 16 compiled classes. The compiled classes supplied with the originals stay in the workspace and are ignored by Git. The baseline build reads the sources and writes its class files to a temporary directory.

| Package | Source classes | Responsibility |
|---|---|---|
| Default | `AetherArena` | Setup, opponent selection, turn loop, knockout and replay |
| `combatant` | `Species`, `Human`, `Orc`, `Elf`, `Combatant` | Species ranges, attributes, health and owned equipment |
| `armament` | `Armament`, `Aetherblade`, `Stormlance`, `Earthcleaver` | Weapon profiles, hit rolls and raw damage |
| `wardgear` | `Wardgear`, `Windwoven`, `Runemail`, `Aetherplate` | Protection, damage reduction and wear |
| `utility` | `Chronicle`, `InputValidator` | Terminal presentation and input |

The [SHA-256 manifest](legacy-java.sha256) inventories every Java source from the workspace root. The [legacy directory](../legacy-java) remains the authority for combat rules.

## Character setup and RNG

| Menu choice | Species | Initial health | Initial strength | Initial dexterity |
|---:|---|---:|---:|---:|
| 1 | Human | 80–279 | 75–174 | 50–99 |
| 2 | Orc | 80–279 | 75–224 | 50–149 |
| 3 | Elf | 80–179 | 75–174 | 200–299 |

`Combatant` rolls health, strength and dexterity in that order. Each roll is `min + nextInt(max - min + 1)` and includes both endpoints. The player chooses species, armament and wardgear. The enemy rolls species, armament and wardgear in that order with separate `nextInt(3) + 1` calls on the arena RNG. Duplicates between combatants are allowed. The arena creates separate combatant, weapon and wardgear objects for each side, including when the models match. The arena, each combatant, each weapon and each wardgear instance create their own `Random`. [Combatant](../legacy-java/combatant/Combatant.java) · [AetherArena](../legacy-java/AetherArena.java)

## Armament and attacks

| Menu choice | Armament | Base damage | Weapon dexterity rating | Base hit threshold | Hit roll | Strength divisor | Random damage bonus |
|---:|---|---:|---:|---:|---:|---:|---:|
| 1 | Aetherblade | 50 | 10 | 50 | 1–100 | 12 | 0–4 |
| 2 | Stormlance | 75 | 15 | 54 | 1–97 | 10 | 0–14 |
| 3 | Earthcleaver | 140 | 25 | 59 | 1–94 | 8 | 0–19 |

| Attack choice | Label | Added to hit threshold |
|---:|---|---:|
| 1 | Swift Strike | 2 |
| 2 | Crushing Blow | 4 |
| 3 | Signature Strike | 6 |

```text
threshold = baseHitThreshold + weaponDexterityRating - attackerDexterity / 10
            + attackerArmourDexterityRating / 10 + attackChoice * 2
hit = roll >= threshold
rawDamage = baseDamage + attackerStrength / strengthDivisor + damageBonus  (hit)
rawDamage = 0                                                            (miss)
```

Division uses Java integer truncation toward zero. The weapon rolls the damage bonus only after a hit. A higher attack choice raises the threshold and lowers the chance to hit. All three choices share the same damage formula for a given weapon. The weapon and the **attacker’s** armour supply the fields called `dexterityCost` in source. Both fields affect hit odds without spending dexterity. All three attacks are available each turn. [Aetherblade](../legacy-java/armament/Aetherblade.java) · [Stormlance](../legacy-java/armament/Stormlance.java) · [Earthcleaver](../legacy-java/armament/Earthcleaver.java) · [AetherArena](../legacy-java/AetherArena.java) · [Chronicle](../legacy-java/utility/Chronicle.java)

## Wardgear and damage resolution

| Menu choice | Legacy display name | Initial protection | Armour dexterity rating | Initial reduction | Protection lost |
|---:|---|---:|---:|---:|---|
| 1 | Windwoven Armour | 50 | 10 | 5 | Every incoming attempt, `nextInt(1) + 1 + reducedDamage / 10` |
| 2 | Runemail Armour | 75 | 20 | 7 | When reduced damage is at least 50, `nextInt(10) + 5` (5–14) |
| 3 | Aetherplate Armour | 100 | 30 | 10 | When reduced damage is at least 75, `nextInt(20) + 9` (9–28) |

The defender’s wardgear turns positive raw damage into `rawDamage - currentProtection / 10`. Zero raw damage stays zero. The arena calls its wear method with that reduced damage before applying health loss, so protection lost on this turn affects later turns. Windwoven consumes a `nextInt(1)` draw and loses one protection on a miss. The other two armours only draw for wear at or above their thresholds. Protection is signed and can drop below zero. At −9 there is zero reduction, and at −10 a positive strike gains one damage. Reduced damage is also unclamped. The arena records a hit and subtracts health only when reduced damage is positive. [Wardgear](../legacy-java/wardgear/Wardgear.java) · [Windwoven](../legacy-java/wardgear/Windwoven.java) · [Runemail](../legacy-java/wardgear/Runemail.java) · [Aetherplate](../legacy-java/wardgear/Aetherplate.java) · [AetherArena](../legacy-java/AetherArena.java)

## Turns, knockout and replay

- The player goes first every match. The arena alternates after each resolved attack, including a miss. Dexterity affects hit odds only. The enemy picks from all three attacks with `nextInt(3) + 1` every time it acts. All three choices are legal, so the enemy policy needs no fallback. [AetherArena](../legacy-java/AetherArena.java)
- Damage can take internal health below zero, and `getHealth()` exposes zero in that case. A defender at zero ends the match immediately. The result names the player `Champion` or the opponent `Adversary`. The sequential loop yields one winner and prevents retaliation after a finishing hit. [Combatant](../legacy-java/combatant/Combatant.java) · [AetherArena](../legacy-java/AetherArena.java)
- The scanner retries invalid or out-of-range input without advancing combat. It uses `Integer.parseInt(input.nextLine())` without trimming and only catches number format errors, so end-of-input raises an exception in the console. Replay choice 1 reopens all three player setup menus and constructs fresh combatants, rolls, weapons and armour for both sides. Choice 2 exits. The arena resets the winner, game-over and turn flags. [InputValidator](../legacy-java/utility/InputValidator.java) · [AetherArena](../legacy-java/AetherArena.java)

## Reconciliation with planning

- The PRD inventory, species ranges and attack labels match. The terminal title is *Echoes of Aether: The Trial of Champions*. The source displays the full names Windwoven Armour, Runemail Armour and Aetherplate Armour.
- Stormlance’s comment says 1–98 and Earthcleaver’s says 1–95. Their executable bounds are `nextInt(97) + 1` and `nextInt(94) + 1`.
- The PRD’s proposed resource indicators and action costs must reflect static dexterity ratings and hit odds. An expendable resource, a dexterity gate, a damage multiplier or a protection floor would change combat.
- Legacy replay rebuilds both fighters and repeats loadout selection. Preserve that reset in migration. A browser shortcut that preselects the prior loadout is a UI proposal. The original offers no pre-confirmation reroll.
- The PRD requests a source-only archive in Git. The supplied workspace includes compiled originals, so preserve them in place and exclude them from tracking. Git preserves the archived Java bytes across checkouts.

## Verification evidence

From the workspace root on macOS, the following compiled and ran the original with Temurin 25.0.1 and Java 21 bytecode targeting. Compilation exited 0 with six existing `[this-escape]` lint warnings in the weapon and wardgear constructors. The characterization harness compiled without warnings. Its fixed-endpoint fixtures complement source inspection of the constructor RNG bounds and 100 live rolls per species. Scripted rolls provide deterministic weapon, armour and turn checks. The stock smoke runs the uninstrumented console using its normal random rolls.

```sh
set -e
export JAVA_HOME="$(/usr/libexec/java_home -F -v 25)"
"$JAVA_HOME/bin/java" -version
env JAVA_HOME="$JAVA_HOME" mvn -v
build_dir="$(mktemp -d "${TMPDIR:-/tmp}/aether-f00.XXXXXXXX")"
find legacy-java -type f -name '*.java' -print | LC_ALL=C sort > "$build_dir/sources.txt"
"$JAVA_HOME/bin/javac" --release 21 -Xlint:all -d "$build_dir" @"$build_dir/sources.txt"
printf 'Compiled %s original source files to %s\n' "$(wc -l < "$build_dir/sources.txt" | tr -d ' ')" "$build_dir"
"$JAVA_HOME/bin/javac" --release 21 -Xlint:all -cp "$build_dir" -d "$build_dir" docs/checks/LegacyBaseline.java
"$JAVA_HOME/bin/java" -cp "$build_dir" LegacyBaseline
python3 - "$JAVA_HOME/bin/java" "$build_dir" <<'PY'
import re
import subprocess
import sys

java, classes = sys.argv[1:]
process = subprocess.run([java, '-cp', classes, 'AetherArena'],
                         input='1\n2\n3\n' + '2\n' * 300,
                         text=True, capture_output=True, timeout=10, check=True)
output = re.sub(r'\x1b\[[0-9;]*m', '', process.stdout)
actions = [line.strip() for line in output.splitlines() if ' | Damage ' in line]
winners = re.findall(r'^  (Champion|Adversary) wins the trial\.$', output, re.M)
assert actions and len(winners) == 1 and not process.stderr
assert all(line.startswith(('Champion' if i % 2 == 0 else 'Adversary') + ' | ')
           for i, line in enumerate(actions))
assert actions[-1].startswith(winners[0] + ' | ') and ' | Hit | ' in actions[-1]
assert output.count('Another Trial') == 1
print(f'PASS stock console exit {process.returncode}, {len(actions)} alternating turns, {winners[0]} won')
PY
```

```text
PASS species catalog, rolled ranges and fixed endpoints
PASS all weapons and attack choices, exact RNG bounds, threshold equality and damage
PASS all wardgear, post-reduction thresholds, miss wear and negative protection
PASS input retry, player-first turns, both knockout paths and fresh replay state
PASS stock console exit 0, 12 alternating turns, Adversary won
```

The stock transcript varies with RNG. The deterministic console fixture verified a player miss, the enemy’s finishing hit for 82 damage, then replay and a player finishing hit for 55 damage. It checked armour state and equipment identity across both matches. [Characterization harness](checks/LegacyBaseline.java)

Verify the preserved sources from the workspace root.

```sh
shasum -a 256 -c docs/legacy-java.sha256
```

All 16 source hashes passed. The following provenance check also passed for all 16 source files and all 16 supplied classes.

```sh
python3 - <<'PY'
from pathlib import Path
from zipfile import ZipFile

legacy = Path('legacy-java')
original = Path('../Maaz_Java_3')
with ZipFile('../Maaz_Java_3.zip') as archive:
    for suffix in ('.java', '.class'):
        names = {str(p.relative_to(legacy)) for p in legacy.rglob(f'*{suffix}')}
        originals = {str(p.relative_to(original)) for p in original.rglob(f'*{suffix}')}
        archived = {name.removeprefix('Maaz_Java_3/') for name in archive.namelist()
                    if name.startswith('Maaz_Java_3/') and name.endswith(suffix)}
        assert names == originals == archived, (suffix, names ^ originals, names ^ archived)
        for name in sorted(names):
            assert (legacy / name).read_bytes() == (original / name).read_bytes() == archive.read('Maaz_Java_3/' + name), name
        print(f'PASS {len(names)} {suffix} files matched sibling originals and ZIP byte-for-byte')
PY
```
