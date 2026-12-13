package ca.trios.aether.domain;

import java.util.function.Supplier;

public final class Combatant {
    private final Loadout loadout;
    private final Attributes attributes;
    private final RandomSource weaponRandom;
    private final Armour armour;
    private int health;

    static Combatant roll(Loadout loadout, Supplier<RandomSource> randomSources) {
        return create(loadout, null, randomSources);
    }

    static Combatant create(Loadout loadout, Attributes issuedAttributes, Supplier<RandomSource> randomSources) {
        RandomSource weaponRandom = randomSources.get();
        Armour armour = new Armour(loadout.armour(), randomSources.get());
        Attributes attributes = issuedAttributes != null ? issuedAttributes
                : loadout.species().rollAttributes(randomSources.get());
        return new Combatant(loadout, attributes, weaponRandom, armour);
    }

    private Combatant(Loadout loadout, Attributes attributes, RandomSource weaponRandom, Armour armour) {
        this.loadout = loadout;
        this.attributes = attributes;
        this.weaponRandom = weaponRandom;
        this.armour = armour;
        this.health = attributes.maxHealth();
    }

    Strike strike(AttackType attack) {
        WeaponProfile weapon = loadout.weapon();
        int hitRoll = weapon.rollToHit(weaponRandom);
        int threshold = weapon.hitThreshold(attributes.dexterity(), loadout.armour(), attack);
        int rawDamage = hitRoll >= threshold ? weapon.rollDamage(attributes.strength(), weaponRandom) : 0;
        return new Strike(hitRoll, threshold, rawDamage);
    }

    int defend(int rawDamage) {
        int reducedDamage = armour.defend(rawDamage);
        if (reducedDamage > 0) {
            health -= reducedDamage;
        }
        return reducedDamage;
    }

    int health() {
        return Math.max(health, 0);
    }

    Snapshot snapshot() {
        return new Snapshot(loadout, attributes, health(), armour.protection());
    }

    public record Snapshot(Loadout loadout, Attributes attributes, int health, int protection) {
    }

    record Strike(int hitRoll, int hitThreshold, int rawDamage) {
    }
}
