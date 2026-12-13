package utility;

import armament.Armament;
import combatant.Combatant;
import wardgear.Wardgear;

public class Chronicle {
    private static final String RESET = "\u001B[0m";
    private static final String GOLD = "\u001B[33m";
    private static final String CYAN = "\u001B[36m";
    private static final String RED = "\u001B[31m";
    private static final String GREEN = "\u001B[32m";
    private static final String NEUTRAL = "\u001B[37m";
    private static final String RULE = "  ------------------------------------------------------";

    private static final String SWIFT_STRIKE = "Swift Strike";
    private static final String CRUSHING_BLOW = "Crushing Blow";
    private static final String SIGNATURE_STRIKE = "Signature Strike";

    public void welcome() {
        System.out.println();
        artwork("""
                  .----------------------------------------------.
                  |               *      /\\      *               |
                  |                     <  >                     |
                  |               Echoes of Aether               |
                  |            The Trial of Champions            |
                  |                *     \\/     *                |
                  '----------------------------------------------'
                """);
    }

    public void thankYou(String winner) {
        heading("Trial Complete");
        String colour = "Champion".equals(winner) ? GREEN : RED;
        System.out.printf("%s  %s wins the trial.%s%n", colour, winner, RESET);
        System.out.println(NEUTRAL + "  Thank you for entering the arena." + RESET);
    }

    public void playAgain() {
        heading("Another Trial");
        prompt("Would you like to enter the arena again?");
        option(1, "Yes");
        option(2, "No");
    }

    public void combatantMenu() {
        heading("Choose Your Champion");
        artwork("""
                      .---.
                     /_____\\
                     | o o |
                      \\_-_/
                    __/|_|\\__
                   /  /[+]\\  \\
                  /__/|___|\\__\\
                     /_/ \\_\\
                    /__| |__\\
                """);
        prompt("Choose your species.");
        option(1, "Human");
        option(2, "Orc");
        option(3, "Elf");
    }

    public void weaponMenu() {
        heading("The Forge");
        artwork("""
                        /\\
                       /  \\
                       |  |
                       || |
                       || |
                       |__|
                    o==[__]==o
                       |##|
                        ()
                """);
        prompt("Choose your armament.");
        option(1, "Aetherblade");
        option(2, "Stormlance");
        option(3, "Earthcleaver");
    }

    public void armourMenu() {
        heading("The Wardgear Rack");
        artwork("""
                    .-----------.
                    | .-------. |
                    | |  /\\   | |
                    | | <  >  | |
                     \\ '----'  /
                      '._   _.'
                         '-'
                """);
        prompt("Choose your armour.");
        option(1, "Windwoven Armour");
        option(2, "Runemail Armour");
        option(3, "Aetherplate Armour");
    }

    public void attackMenu() {
        heading("Champion's Turn");
        prompt("Choose your attack.");
        option(1, SWIFT_STRIKE);
        option(2, CRUSHING_BLOW);
        option(3, SIGNATURE_STRIKE);
    }

    public void invalidEquipment(String equipment) {
        prompt("Choose a valid " + equipment + ".");
    }

    public void stats(Combatant player, Armament playerWeapon, Wardgear playerArmour,
            Combatant enemy, Armament enemyWeapon, Wardgear enemyArmour) {
        heading("The Contenders");
        profile("Champion", CYAN, player, playerWeapon, playerArmour);
        System.out.println();
        profile("Adversary", RED, enemy, enemyWeapon, enemyArmour);
    }

    public void turnStats(Combatant player, Wardgear playerArmour,
            Combatant enemy, Wardgear enemyArmour) {
        System.out.printf("%s  %-10s%s  Health %3d  |  Armour protection %4d%n",
                CYAN, "Champion", RESET, player.getHealth(), playerArmour.getProtectionAmount());
        System.out.printf("%s  %-10s%s  Health %3d  |  Armour protection %4d%n",
                RED, "Adversary", RESET, enemy.getHealth(), enemyArmour.getProtectionAmount());
    }

    public void hitAmount(boolean playerTurn, int attackChoice, int amount) {
        attackResult(playerTurn, attackChoice, "Hit", amount);
    }

    public void miss(boolean playerTurn, int attackChoice) {
        attackResult(playerTurn, attackChoice, "Miss", 0);
    }

    private void heading(String title) {
        System.out.println();
        System.out.println(NEUTRAL + RULE + RESET);
        System.out.println(GOLD + "  " + title + RESET);
        System.out.println(NEUTRAL + RULE + RESET);
    }

    private void artwork(String drawing) {
        System.out.println(GOLD + drawing.stripTrailing() + RESET);
        System.out.println();
    }

    private void prompt(String message) {
        System.out.println(CYAN + "  " + message + RESET);
    }

    private void option(int number, String label) {
        System.out.printf("%s  %d)%s %s%n", CYAN, number, RESET, label);
    }

    private void profile(String role, String colour, Combatant combatant,
            Armament armament, Wardgear wardgear) {
        System.out.printf("%s  %s (%s)%s%n", colour, role, combatant.getType(), RESET);
        System.out.printf("  Health %3d  |  Strength %3d  |  Dexterity %3d%n",
                combatant.getHealth(), combatant.getStrength(), combatant.getDexterity());
        System.out.printf("  Armament  %-20s Damage %3d  |  Dex cost %2d%n",
                armament.getType(), armament.getBaseDamage(), armament.getDexterityCost());
        System.out.printf("  Wardgear  %-20s Protection %3d%n",
                wardgear.getType(), wardgear.getProtectionAmount());
    }

    private void attackResult(boolean playerTurn, int choice, String result, int amount) {
        String role = playerTurn ? "Champion" : "Adversary";
        String colour = playerTurn ? CYAN : RED;
        String resultColour = playerTurn && amount > 0 ? GREEN : NEUTRAL;
        System.out.printf("%n%s  %s%s | %s | %s%s%s | %sDamage %d%s%n",
                colour, role, RESET, attackName(choice), resultColour, result, RESET,
                amount > 0 ? RED : NEUTRAL, amount, RESET);
    }

    private String attackName(int choice) {
        switch (choice) {
            case 1:
                return SWIFT_STRIKE;
            case 2:
                return CRUSHING_BLOW;
            case 3:
                return SIGNATURE_STRIKE;
            default:
                return "Attack #" + choice;
        }
    }
}
