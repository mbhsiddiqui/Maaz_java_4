# Combat Mechanics

The player opens every duel. A surviving opponent randomly chooses one of the three attacks. Even a miss passes the turn. A knockout ends combat immediately.

Using the [equipment table](Species-Weapons-and-Wardgear.md), Java computes the following with integer division toward zero.

```text
threshold = weapon base threshold + weapon dexterity rating
            - attacker dexterity / 10 + attacker armour rating / 10
            + strike modifier
```

Swift Strike adds 2, Crushing Blow adds 4 and Signature Strike adds 6. A roll equal to or above the threshold hits. Raising the threshold makes hits less likely. Dexterity is never spent.

On a hit, draw the weapon bonus and add it to base damage and strength divided by the weapon divisor. Subtract the defender’s current protection divided by 10. A miss yields zero damage and skips the bonus draw. Apply wear using reduced damage before subtracting positive damage from health.

**Example.** With Aetherblade, 90 dexterity and Runemail, Swift Strike needs 55 (50 + 10 − 9 + 2 + 2). A hit with 120 strength and bonus 3 yields 63 raw damage. Fresh Windwoven reduces that to 58 and loses 6 protection, leaving 44. A miss would still cost Windwoven 1 protection, including the legacy single-value random draw.

Protection can go negative. At −10 it increases positive damage by one. Displayed health stops at zero and reported damage is capped at remaining health. The executable Assignment 3 rules and edge cases are traced in `docs/LEGACY-AUDIT.md`.

[Wiki home](Home.md)
