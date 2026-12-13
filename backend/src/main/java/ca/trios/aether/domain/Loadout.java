package ca.trios.aether.domain;

import java.util.Objects;

public record Loadout(Species species, WeaponProfile weapon, ArmourProfile armour) {
    public Loadout {
        Objects.requireNonNull(species, "Species is required");
        Objects.requireNonNull(weapon, "Weapon is required");
        Objects.requireNonNull(armour, "Armour is required");
    }
}
