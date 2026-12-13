package ca.trios.aether.application;

import ca.trios.aether.domain.ArmourProfile;
import ca.trios.aether.domain.AttackResult;
import ca.trios.aether.domain.AttackType;
import ca.trios.aether.domain.Attributes;
import ca.trios.aether.domain.Battle;
import ca.trios.aether.domain.Combatant;
import ca.trios.aether.domain.Loadout;
import ca.trios.aether.domain.Species;
import ca.trios.aether.domain.WeaponProfile;

import java.util.Arrays;
import java.util.List;
import java.util.UUID;

public final class ArenaViews {
    private ArenaViews() {}

    public enum Cosmetic { ASH, EMBER, TIDE }

    public record Range(int min, int max) {
        static Range from(Species.Range range) {
            return new Range(range.min(), range.max());
        }
    }

    public record SpeciesOption(Species id, String name, Range maxHealth, Range strength, Range dexterity) {}

    public record WeaponOption(WeaponProfile id, String name, int baseDamage, int dexterityRating,
                               int baseHitThreshold, int maxHitRoll) {}

    public record ArmourOption(ArmourProfile id, String name, int initialProtection, int dexterityRating) {}

    public record AttackOption(AttackType id, String name, int thresholdIncrease) {}

    public record Catalog(List<SpeciesOption> species, List<WeaponOption> weapons, List<ArmourOption> armour,
                          List<AttackOption> attacks, List<Cosmetic> cosmetics) {
        public Catalog {
            species = List.copyOf(species);
            weapons = List.copyOf(weapons);
            armour = List.copyOf(armour);
            attacks = List.copyOf(attacks);
            cosmetics = List.copyOf(cosmetics);
        }
    }

    public static Catalog catalog() {
        return new Catalog(
                Arrays.stream(Species.values()).map(species -> new SpeciesOption(species, species.displayName(),
                        Range.from(species.healthRange()), Range.from(species.strengthRange()),
                        Range.from(species.dexterityRange()))).toList(),
                Arrays.stream(WeaponProfile.values()).map(weapon -> new WeaponOption(weapon, weapon.displayName(),
                        weapon.baseDamage(), weapon.dexterityRating(), weapon.baseHitThreshold(),
                        weapon.maxHitRoll())).toList(),
                Arrays.stream(ArmourProfile.values()).map(armour -> new ArmourOption(armour, armour.displayName(),
                        armour.initialProtection(), armour.dexterityRating())).toList(),
                Arrays.stream(AttackType.values()).map(attack -> new AttackOption(attack, attack.displayName(),
                        attack.thresholdIncrease())).toList(),
                List.of(Cosmetic.values()));
    }

    public record Equipment(Species species, WeaponProfile weapon, ArmourProfile armour) {
        static Equipment from(Loadout loadout) {
            return new Equipment(loadout.species(), loadout.weapon(), loadout.armour());
        }
    }

    public record Stats(int maxHealth, int strength, int dexterity) {
        static Stats from(Attributes attributes) {
            return new Stats(attributes.maxHealth(), attributes.strength(), attributes.dexterity());
        }
    }

    public record CharacterSheet(UUID id, String name, Cosmetic cosmetic, Equipment loadout, Stats attributes) {}

    public record Fighter(String name, Cosmetic cosmetic, Equipment loadout, Stats attributes,
                          int health, int protection) {
        static Fighter from(String name, Cosmetic cosmetic, Combatant.Snapshot fighter) {
            return new Fighter(name, cosmetic, Equipment.from(fighter.loadout()), Stats.from(fighter.attributes()),
                    fighter.health(), fighter.protection());
        }
    }

    public record BattleState(UUID id, long revision, Battle.Phase phase, Battle.Side turn, Battle.Side winner,
                              int turnsResolved, Fighter player, Fighter enemy, List<AttackType> availableAttacks) {
        public BattleState {
            availableAttacks = List.copyOf(availableAttacks);
        }
    }

    public record CombatEvent(String id, int sequence, Battle.Side actor, Battle.Side target, AttackType attack,
                              boolean hit, int damage, int healthBefore, int healthAfter,
                              int protectionBefore, int protectionAfter, Battle.Phase phaseAfter,
                              Battle.Side nextTurn, Battle.Side winner) {
        static CombatEvent from(UUID battleId, AttackResult result) {
            var after = result.after();
            boolean playerAttacked = result.attacker() == Battle.Side.PLAYER;
            var defender = playerAttacked ? after.enemy() : after.player();
            return new CombatEvent(battleId + ":" + after.turnsResolved(), after.turnsResolved(), result.attacker(),
                    playerAttacked ? Battle.Side.ENEMY : Battle.Side.PLAYER, result.attack(), result.hit(),
                    result.defenderHealthBefore() - defender.health(), result.defenderHealthBefore(), defender.health(),
                    result.defenderProtectionBefore(), defender.protection(), after.phase(),
                    turn(after.phase()), ArenaViews.winner(after.phase()));
        }
    }

    public record BattleUpdate(BattleState battle, List<CombatEvent> events) {
        public BattleUpdate {
            events = List.copyOf(events);
        }
    }

    static Battle.Side turn(Battle.Phase phase) {
        return switch (phase) {
            case PLAYER_TURN -> Battle.Side.PLAYER;
            case ENEMY_TURN -> Battle.Side.ENEMY;
            case PLAYER_WON, ENEMY_WON -> null;
        };
    }

    static Battle.Side winner(Battle.Phase phase) {
        return switch (phase) {
            case PLAYER_TURN, ENEMY_TURN -> null;
            case PLAYER_WON -> Battle.Side.PLAYER;
            case ENEMY_WON -> Battle.Side.ENEMY;
        };
    }
}
