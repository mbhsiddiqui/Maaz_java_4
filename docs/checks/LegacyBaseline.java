import armament.Aetherblade;
import armament.Armament;
import armament.Earthcleaver;
import armament.Stormlance;
import combatant.Combatant;
import combatant.Elf;
import combatant.Human;
import combatant.Orc;
import combatant.Species;
import utility.Chronicle;
import wardgear.Aetherplate;
import wardgear.Runemail;
import wardgear.Wardgear;
import wardgear.Windwoven;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.PrintStream;
import java.lang.reflect.Field;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;

public class LegacyBaseline {
    public static void main(String[] args) throws ReflectiveOperationException {
        verifySpecies(new Human(), 80, 279, 75, 174, 50, 99);
        verifySpecies(new Orc(), 80, 279, 75, 224, 50, 149);
        verifySpecies(new Elf(), 80, 179, 75, 174, 200, 299);
        System.out.println("PASS species catalog, rolled ranges and fixed endpoints");

        verifyWeapon(new Aetherblade(), 50, 10, 100, 56, 12, 5);
        verifyWeapon(new Stormlance(), 75, 15, 97, 65, 10, 15);
        verifyWeapon(new Earthcleaver(), 140, 25, 94, 80, 8, 20);
        System.out.println("PASS all weapons and attack choices, exact RNG bounds, threshold equality and damage");

        verifyArmour();
        System.out.println("PASS all wardgear, post-reduction thresholds, miss wear and negative protection");

        verifyConsole();
        System.out.println("PASS input retry, player-first turns, both knockout paths and fresh replay state");
    }

    private static void verifySpecies(Species species, int minHealth, int maxHealth,
                                      int minStrength, int maxStrength, int minDexterity, int maxDexterity) {
        expect(List.of(minHealth, maxHealth, minStrength, maxStrength, minDexterity, maxDexterity),
                List.of(species.getMinInitHealth(), species.getMaxInitHealth(),
                        species.getMinInitStrength(), species.getMaxInitStrength(),
                        species.getMinInitDexterity(), species.getMaxInitDexterity()), species.getType());
        expect(species.getClass().getSimpleName(), species.getType(), "species label");
        for (int sample = 0; sample < 100; sample++) {
            Combatant fighter = new Combatant(species, new Aetherblade(), new Windwoven());
            check(fighter.getHealth() >= minHealth && fighter.getHealth() <= maxHealth, "health range");
            check(fighter.getStrength() >= minStrength && fighter.getStrength() <= maxStrength, "strength range");
            check(fighter.getDexterity() >= minDexterity && fighter.getDexterity() <= maxDexterity,
                    "dexterity range");
        }
        verifyFixedRoll(minHealth, minStrength, minDexterity);
        verifyFixedRoll(maxHealth, maxStrength, maxDexterity);
    }

    private static void verifyFixedRoll(int health, int strength, int dexterity) {
        Species fixed = new Species("Fixed", health, health, strength, strength, dexterity, dexterity) {};
        Combatant fighter = new Combatant(fixed, new Aetherblade(), new Windwoven());
        expect(List.of(health, strength, dexterity),
                List.of(fighter.getHealth(), fighter.getStrength(), fighter.getDexterity()), "fixed roll");
    }

    private static void verifyWeapon(Armament weapon, int baseDamage, int dexterityCost,
                                     int rollBound, int swiftThreshold, int strengthDivisor, int damageBound)
            throws ReflectiveOperationException {
        expect(weapon.getClass().getSimpleName(), weapon.getType(), "weapon label");
        expect(baseDamage, weapon.getBaseDamage(), "base damage");
        expect(dexterityCost, weapon.getDexterityCost(), "weapon dexterity rating");
        Wardgear attackerArmour = new Windwoven();
        Combatant attacker = new Combatant(new Human(), weapon, attackerArmour);
        attacker.setStrength(121);
        attacker.setDexterity(79);
        int damageFloor = baseDamage + 121 / strengthDivisor;
        for (int choice = 1; choice <= 3; choice++) {
            int threshold = swiftThreshold + (choice - 1) * 2;
            replaceField(Armament.class, weapon, "randNum", new Rolls(rollBound, threshold - 2));
            expect(0, weapon.strike(attacker, attackerArmour, choice), "roll one below threshold");
            replaceField(Armament.class, weapon, "randNum", new Rolls(rollBound, threshold - 1, damageBound, 0));
            expect(damageFloor, weapon.strike(attacker, attackerArmour, choice), "roll equal to threshold");
            replaceField(Armament.class, weapon, "randNum",
                    new Rolls(rollBound, rollBound - 1, damageBound, damageBound - 1));
            expect(damageFloor + damageBound - 1, weapon.strike(attacker, attackerArmour, choice),
                    "maximum rolls");
        }
        attacker.equipArmour(new Aetherplate());
        replaceField(Armament.class, weapon, "randNum", new Rolls(rollBound, swiftThreshold - 1));
        expect(0, weapon.strike(attacker, attacker.getArmour(), 1), "heavier attacker armour raises threshold");
        expect(79, attacker.getDexterity(), "strikes leave dexterity unchanged");
    }

    private static void verifyArmour() throws ReflectiveOperationException {
        Wardgear windwoven = new Windwoven();
        expect(List.of("Windwoven Armour", 50, 10), armourProfile(windwoven), "Windwoven profile");
        Rolls missWear = new Rolls(1, 0);
        replaceField(Wardgear.class, windwoven, "randNum", missWear);
        expect(0, windwoven.damageReduction(0), "a miss stays at zero");
        windwoven.setArmourEffectiveness(0);
        missWear.verifyConsumed();
        expect(49, windwoven.getProtectionAmount(), "Windwoven wears on a miss");
        expect(16, windwoven.damageReduction(20), "current protection uses integer division");
        expect(-3, windwoven.damageReduction(1), "reduction does not clamp a positive input");
        for (int turn = 0; turn < 59; turn++) {
            replaceField(Wardgear.class, windwoven, "randNum", new Rolls(1, 0));
            windwoven.setArmourEffectiveness(0);
        }
        expect(-10, windwoven.getProtectionAmount(), "protection can cross zero");
        expect(21, windwoven.damageReduction(20), "negative protection can increase damage");
        expect(50, new Windwoven().getProtectionAmount(), "same model has independent protection");

        verifyHeavyArmour(new Runemail(), "Runemail Armour", 75, 20, 50, 10, 5);
        verifyHeavyArmour(new Aetherplate(), "Aetherplate Armour", 100, 30, 75, 20, 9);
    }

    private static List<Object> armourProfile(Wardgear armour) {
        return List.of(armour.getType(), armour.getProtectionAmount(), armour.getDexterityCost());
    }

    private static void verifyHeavyArmour(Wardgear armour, String label, int protection, int dexterityCost,
                                          int threshold, int wearBound, int minWear)
            throws ReflectiveOperationException {
        expect(List.of(label, protection, dexterityCost), armourProfile(armour), "wardgear profile");
        replaceField(Wardgear.class, armour, "randNum", new Rolls());
        armour.setArmourEffectiveness(armour.damageReduction(threshold + protection / 10 - 1));
        expect(protection, armour.getProtectionAmount(), "post-reduction value one below threshold");
        replaceField(Wardgear.class, armour, "randNum", new Rolls(wearBound, 0, wearBound, wearBound - 1));
        armour.setArmourEffectiveness(armour.damageReduction(threshold + protection / 10));
        expect(protection - minWear, armour.getProtectionAmount(), "exact threshold with minimum wear");
        armour.setArmourEffectiveness(threshold + 1);
        expect(protection - minWear - (minWear + wearBound - 1), armour.getProtectionAmount(),
                "above threshold with maximum wear");
    }

    private static void verifyConsole() throws ReflectiveOperationException {
        String input = "invalid\n0\n1\n1\n1\n4\n1\n0\n1\n1\n1\n1\n3\n2\n";
        System.setIn(new ByteArrayInputStream(input.getBytes(StandardCharsets.UTF_8)));
        ByteArrayOutputStream capture = new ByteArrayOutputStream();
        PrintStream stdout = System.out;
        MatchSetup setup = new MatchSetup();
        Rolls enemyChoices = new Rolls(3, 1, 3, 1, 3, 0, 3, 1, 3, 1, 3, 1, 3, 0);
        try (PrintStream transcript = new PrintStream(capture, true, StandardCharsets.UTF_8)) {
            System.setOut(transcript);
            replaceField(AetherArena.class, null, "random", enemyChoices);
            replaceField(AetherArena.class, null, "chronicle", setup);
            AetherArena.main(new String[0]);
        } finally {
            System.setOut(stdout);
        }
        enemyChoices.verifyConsumed();

        String output = capture.toString(StandardCharsets.UTF_8).replaceAll("\\x1B\\[[0-9;]*m", "");
        check(output.contains("Enter a whole number.") && output.contains("Enter a number from 1 to 3.")
                && output.contains("Enter a number from 1 to 2."), "console validation retries");
        List<String> results = output.lines().map(String::strip)
                .filter(line -> line.contains(" | Damage ") || line.endsWith("wins the trial."))
                .toList();
        expect(List.of("Champion | Swift Strike | Miss | Damage 0",
                "Adversary | Crushing Blow | Hit | Damage 82", "Adversary wins the trial.",
                "Champion | Signature Strike | Hit | Damage 55", "Champion wins the trial."),
                results, "result order through both matches");
        Combatant firstPlayer = setup.combatants.get(0);
        Combatant firstEnemy = setup.combatants.get(1);
        Combatant nextPlayer = setup.combatants.get(2);
        Combatant nextEnemy = setup.combatants.get(3);
        expect(0, firstPlayer.getHealth(), "defeat health clamp");
        expect(0, nextEnemy.getHealth(), "victory health clamp");
        expect(49, firstEnemy.getArmour().getProtectionAmount(), "defender wears on the player miss");
        expect(41, firstPlayer.getArmour().getProtectionAmount(), "defender wears from reduced damage");
        expect(50, nextPlayer.getArmour().getProtectionAmount(), "fresh armour on replay");
        expect(44, nextEnemy.getArmour().getProtectionAmount(), "target wears on the final hit");
        check(firstPlayer != nextPlayer && firstEnemy != nextEnemy, "replay recreates both combatants");
        check(firstPlayer.getWeapon() != nextPlayer.getWeapon() && firstEnemy.getWeapon() != nextEnemy.getWeapon(),
                "replay recreates both weapons");
        check(firstPlayer.getArmour() != nextPlayer.getArmour() && firstEnemy.getArmour() != nextEnemy.getArmour(),
                "replay recreates both armour instances");
    }

    private static void replaceField(Class<?> owner, Object target, String name, Object value)
            throws ReflectiveOperationException {
        Field field = owner.getDeclaredField(name);
        field.setAccessible(true);
        field.set(target, value);
    }

    private static void expect(Object expected, Object actual, String description) {
        check(expected.equals(actual), description + " expected " + expected + ", got " + actual);
    }

    private static void check(boolean passed, String description) {
        if (!passed) {
            throw new AssertionError(description);
        }
    }

    private static class MatchSetup extends Chronicle {
        private final List<Combatant> combatants = new ArrayList<>();

        @Override
        public void stats(Combatant player, Armament playerWeapon, Wardgear playerArmour,
                          Combatant enemy, Armament enemyWeapon, Wardgear enemyArmour) {
            boolean firstMatch = combatants.isEmpty();
            combatants.add(player);
            combatants.add(enemy);
            expect("Human", player.getType(), "player choice");
            expect("Orc", enemy.getType(), "enemy roll");
            expect("Stormlance", enemyWeapon.getType(), "enemy weapon roll");
            expect(List.of("Windwoven Armour", 50, 10), armourProfile(playerArmour), "fresh player armour");
            expect(armourProfile(playerArmour), armourProfile(enemyArmour), "enemy armour roll");
            check(playerArmour != enemyArmour, "opponents have independent armour");
            player.setHealth(50);
            player.setStrength(120);
            player.setDexterity(70);
            enemy.setStrength(120);
            enemy.setDexterity(70);
            if (!firstMatch) {
                enemy.setHealth(1);
            }
            try {
                Rolls playerRolls = firstMatch ? new Rolls(100, 0) : new Rolls(100, 99, 5, 0);
                Rolls enemyRolls = firstMatch ? new Rolls(97, 96, 15, 0) : new Rolls();
                replaceField(Armament.class, playerWeapon, "randNum", playerRolls);
                replaceField(Armament.class, enemyWeapon, "randNum", enemyRolls);
            } catch (ReflectiveOperationException failure) {
                throw new AssertionError("Could not install legacy test rolls", failure);
            }
            super.stats(player, playerWeapon, playerArmour, enemy, enemyWeapon, enemyArmour);
        }
    }

    private static class Rolls extends Random {
        private static final long serialVersionUID = 1L;
        private final int[] draws;
        private int offset;

        Rolls(int... draws) {
            this.draws = draws;
        }

        @Override
        public int nextInt(int bound) {
            check(offset + 1 < draws.length, "unexpected roll with bound " + bound);
            expect(draws[offset++], bound, "RNG bound");
            int value = draws[offset++];
            check(value >= 0 && value < bound, "invalid fixture roll " + value);
            return value;
        }

        void verifyConsumed() {
            expect(draws.length, offset, "consumed rolls");
        }
    }
}
