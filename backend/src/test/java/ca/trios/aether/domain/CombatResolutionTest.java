package ca.trios.aether.domain;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

import java.util.Arrays;
import java.util.List;
import java.util.stream.Stream;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.params.provider.Arguments.arguments;

class CombatResolutionTest {
    // F00's weapon fixture uses strength 121 and dexterity 79.
    private record WeaponCase(WeaponProfile profile, int hitBound, int swiftThreshold, int rawFloor, int bonusBound,
                              List<Integer> protectionAfterMinimumHit) {
        @Override
        public String toString() {
            return profile.name();
        }
    }

    private record ArmourCase(ArmourProfile profile, int protection, int reduction, int wearBound, int thresholdOffset) {
        @Override
        public String toString() {
            return profile.name();
        }
    }

    private static final List<WeaponCase> WEAPONS = List.of(
            new WeaponCase(WeaponProfile.AETHERBLADE, 100, 56, 60, 5, List.of(44, 70, 100)),
            new WeaponCase(WeaponProfile.STORMLANCE, 97, 65, 87, 15, List.of(41, 70, 91)),
            new WeaponCase(WeaponProfile.EARTHCLEAVER, 94, 80, 155, 20, List.of(34, 70, 91)));

    private static final List<ArmourCase> ARMOURS = List.of(
            new ArmourCase(ArmourProfile.WINDWOVEN, 50, 5, 1, 0),
            new ArmourCase(ArmourProfile.RUNEMAIL, 75, 7, 10, 1),
            new ArmourCase(ArmourProfile.AETHERPLATE, 100, 10, 20, 2));

    private static final List<AttackType> ATTACKS = List.of(AttackType.SWIFT_STRIKE, AttackType.CRUSHING_BLOW,
            AttackType.SIGNATURE_STRIKE);

    static Stream<Arguments> hitCombinations() {
        return WEAPONS.stream().flatMap(weapon -> ARMOURS.stream().flatMap(attackerArmour ->
                ARMOURS.stream().flatMap(defenderArmour -> ATTACKS.stream()
                        .map(attack -> arguments(weapon, attackerArmour, defenderArmour, attack)))));
    }

    static Stream<Arguments> weaponAttacks() {
        return WEAPONS.stream().flatMap(weapon -> ATTACKS.stream().map(attack -> arguments(weapon, attack)));
    }

    @ParameterizedTest(name = "{0}, attacker {1}, defender {2}, {3}")
    @MethodSource("hitCombinations")
    void equalityHitsWithMinimumBonusUsingAttackerAndDefenderArmourInTheirOwnRoles(
            WeaponCase weapon, ArmourCase attackerArmour, ArmourCase defenderArmour, AttackType attack) {
        int threshold = threshold(weapon, attack) + attackerArmour.thresholdOffset();
        int afterProtection = weapon.protectionAfterMinimumHit().get(ARMOURS.indexOf(defenderArmour));
        ScriptedRandom rolls = setupRolls(defenderArmour).then(weapon.hitBound(), threshold - 1, weapon.bonusBound(), 0);
        if (afterProtection < defenderArmour.protection()) {
            rolls.then(defenderArmour.wearBound(), 0);
        }
        Battle battle = Battle.start(new Loadout(Species.HUMAN, weapon.profile(), attackerArmour.profile()), () -> rolls);
        AttackResult result = battle.playerAttack(attack);

        assertTrue(result.hit());
        assertEquals(threshold, result.hitThreshold());
        assertEquals(threshold, result.hitRoll());
        assertEquals(weapon.rawFloor(), result.rawDamage());
        int reducedDamage = weapon.rawFloor() - defenderArmour.reduction();
        assertEquals(reducedDamage, result.reducedDamage());
        assertEquals(279, result.defenderHealthBefore());
        assertEquals(279 - reducedDamage, result.after().enemy().health());
        assertEquals(defenderArmour.protection(), result.defenderProtectionBefore());
        assertEquals(afterProtection, result.after().enemy().protection());
        assertEquals(attackerArmour.protection(), result.after().player().protection());
        assertEquals(79, result.after().player().attributes().dexterity());
        assertEquals((weapon.hitBound() - threshold + 1.0) / weapon.hitBound(),
                weapon.profile().hitProbability(79, attackerArmour.profile(), attack));
        rolls.verifyConsumed();
    }

    @ParameterizedTest
    @MethodSource("weaponAttacks")
    void rollOneBelowThresholdMissesWithoutDrawingBonus(WeaponCase weapon, AttackType attack) {
        int threshold = threshold(weapon, attack);
        ScriptedRandom rolls = setupRolls(ARMOURS.getFirst()).then(weapon.hitBound(), threshold - 2, 1, 0);
        Battle battle = Battle.start(new Loadout(Species.HUMAN, weapon.profile(), ArmourProfile.WINDWOVEN), () -> rolls);
        AttackResult result = battle.playerAttack(attack);

        assertFalse(result.hit());
        assertEquals(threshold - 1, result.hitRoll());
        assertEquals(threshold, result.hitThreshold());
        assertEquals(0, result.rawDamage());
        assertEquals(0, result.reducedDamage());
        assertEquals(279, result.after().enemy().health());
        assertEquals(49, result.after().enemy().protection());
        assertEquals(Battle.Phase.ENEMY_TURN, result.after().phase());
        rolls.verifyConsumed();
    }

    @ParameterizedTest
    @MethodSource("weaponAttacks")
    void maximumHitAndDamageRollsUseExecutableBounds(WeaponCase weapon, AttackType attack) {
        ScriptedRandom rolls = setupRolls(ARMOURS.getFirst())
                .then(weapon.hitBound(), weapon.hitBound() - 1, weapon.bonusBound(), weapon.bonusBound() - 1, 1, 0);
        Battle battle = Battle.start(new Loadout(Species.HUMAN, weapon.profile(), ArmourProfile.WINDWOVEN), () -> rolls);
        AttackResult result = battle.playerAttack(attack);

        assertTrue(result.hit());
        assertEquals(weapon.hitBound(), result.hitRoll());
        assertEquals(weapon.rawFloor() + weapon.bonusBound() - 1, result.rawDamage());
        assertEquals(result.rawDamage() - 5, result.reducedDamage());
        rolls.verifyConsumed();
    }

    @Test
    void catalogNamesAndRatingsMatchLegacy() {
        assertEquals(List.of("Aetherblade", "Stormlance", "Earthcleaver"),
                Arrays.stream(WeaponProfile.values()).map(WeaponProfile::displayName).toList());
        assertEquals(List.of(50, 75, 140), Arrays.stream(WeaponProfile.values()).map(WeaponProfile::baseDamage).toList());
        assertEquals(List.of(10, 15, 25),
                Arrays.stream(WeaponProfile.values()).map(WeaponProfile::dexterityRating).toList());
        assertEquals(List.of("Windwoven Armour", "Runemail Armour", "Aetherplate Armour"),
                Arrays.stream(ArmourProfile.values()).map(ArmourProfile::displayName).toList());
        assertEquals(List.of(10, 20, 30),
                Arrays.stream(ArmourProfile.values()).map(ArmourProfile::dexterityRating).toList());
        assertEquals(List.of("Swift Strike", "Crushing Blow", "Signature Strike"),
                Arrays.stream(AttackType.values()).map(AttackType::displayName).toList());
    }

    private static int threshold(WeaponCase weapon, AttackType attack) {
        return weapon.swiftThreshold() + 2 * ATTACKS.indexOf(attack);
    }

    private static ScriptedRandom setupRolls(ArmourCase defenderArmour) {
        return new ScriptedRandom(200, 199, 100, 46, 50, 29,
                3, 0, 3, 0, 3, ARMOURS.indexOf(defenderArmour),
                200, 199, 100, 0, 50, 0);
    }
}
