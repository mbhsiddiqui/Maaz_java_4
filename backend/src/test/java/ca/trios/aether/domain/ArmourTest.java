package ca.trios.aether.domain;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import static org.junit.jupiter.api.Assertions.assertEquals;

class ArmourTest {
    @Test
    void windwovenConsumesWearRollsOnMissesAndRetainsSignedProtection() {
        ScriptedRandom random = new ScriptedRandom();
        for (int attempt = 0; attempt < 62; attempt++) {
            random.then(1, 0);
        }
        Armour armour = new Armour(ArmourProfile.WINDWOVEN, random);

        for (int attempt = 0; attempt < 59; attempt++) {
            assertEquals(0, armour.defend(0));
        }
        assertEquals(-9, armour.protection());
        assertEquals(1, armour.defend(1), "Negative protection truncates toward zero");
        assertEquals(-10, armour.protection());
        assertEquals(21, armour.defend(20));
        assertEquals(-13, armour.protection(), "Wear uses the reduced damage");
        assertEquals(0, armour.defend(0), "A miss stays at zero with negative protection");
        assertEquals(-14, armour.protection());
        random.verifyConsumed();
    }

    @Test
    void reductionUsesCurrentProtectionAndDoesNotClampPositiveInput() {
        ScriptedRandom random = new ScriptedRandom(1, 0, 1, 0, 1, 0);
        Armour armour = new Armour(ArmourProfile.WINDWOVEN, random);
        assertEquals(0, armour.defend(0));
        assertEquals(49, armour.protection());
        assertEquals(-3, armour.defend(1));
        assertEquals(48, armour.protection());
        assertEquals(16, armour.defend(20));
        assertEquals(46, armour.protection());
        random.verifyConsumed();
    }

    @ParameterizedTest
    @CsvSource({
            "RUNEMAIL, 75, 50, 10, 5",
            "AETHERPLATE, 100, 75, 20, 9"
    })
    void heavyArmourDrawsOnlyAtOrAboveItsReducedDamageThreshold(ArmourProfile profile, int initialProtection,
                                                                int threshold, int wearBound, int minimumWear) {
        ScriptedRandom random = new ScriptedRandom(wearBound, 0, wearBound, wearBound - 1);
        Armour armour = new Armour(profile, random);

        assertEquals(0, armour.defend(0));
        assertEquals(threshold - 1, armour.defend(threshold - 1 + initialProtection / 10));
        assertEquals(initialProtection, armour.protection());

        assertEquals(threshold, armour.defend(threshold + initialProtection / 10));
        int protectionAfterFirstHit = initialProtection - minimumWear;
        assertEquals(protectionAfterFirstHit, armour.protection());
        assertEquals(threshold + 1, armour.defend(threshold + 1 + protectionAfterFirstHit / 10));
        assertEquals(protectionAfterFirstHit - minimumWear - wearBound + 1, armour.protection());
        random.verifyConsumed();
    }
}
