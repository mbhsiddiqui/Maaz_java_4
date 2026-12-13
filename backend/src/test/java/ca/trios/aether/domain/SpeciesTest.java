package ca.trios.aether.domain;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import static org.junit.jupiter.api.Assertions.assertEquals;

class SpeciesTest {
    @ParameterizedTest
    @CsvSource({
            "HUMAN, Human, 279, 174, 50, 99",
            "ORC, Orc, 279, 224, 50, 149",
            "ELF, Elf, 179, 174, 200, 299"
    })
    void rollsBothInclusiveEndpointsInLegacyOrder(Species species, String name, int maxHealth, int maxStrength,
                                                   int minDexterity, int maxDexterity) {
        assertEquals(name, species.displayName());
        assertEquals(new Species.Range(80, maxHealth), species.healthRange());
        assertEquals(new Species.Range(75, maxStrength), species.strengthRange());
        assertEquals(new Species.Range(minDexterity, maxDexterity), species.dexterityRange());

        int healthBound = maxHealth - 80 + 1;
        int strengthBound = maxStrength - 75 + 1;
        int dexterityBound = maxDexterity - minDexterity + 1;
        ScriptedRandom minimum = new ScriptedRandom(healthBound, 0, strengthBound, 0, dexterityBound, 0);
        assertEquals(new Attributes(80, 75, minDexterity), species.rollAttributes(minimum));
        minimum.verifyConsumed();

        ScriptedRandom maximum = new ScriptedRandom(healthBound, healthBound - 1, strengthBound, strengthBound - 1,
                dexterityBound, dexterityBound - 1);
        assertEquals(new Attributes(maxHealth, maxStrength, maxDexterity), species.rollAttributes(maximum));
        maximum.verifyConsumed();
    }
}
