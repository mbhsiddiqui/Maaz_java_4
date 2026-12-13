
import utility.*;
import combatant.*;
import armament.*;
import wardgear.*;
import java.util.Random;

public class AetherArena {
    // general objects
    private static Random random = new Random();

    // player/enemy objects
    private static Combatant player; // non-instantiated!
    private static Combatant enemy;

    // general objects
    private static Chronicle chronicle = new Chronicle();
    private static InputValidator inputValidator = new InputValidator();

    // vars
    private static boolean gameOver = false;
    private static boolean isPlayerTurn = true;
    private static boolean isPlayer = true; // flag to determine if we are creating a player or enemy
    private static boolean goodPick = false;
    private static int attackChoice;
    private static int damage;
    private static String winner = "";
    private static int minChoice = 1;
    private static int maxChoice = 3;
    private static int speciesChoice;
    private static int weaponChoice;
    private static int armourChoice;

    public static void main(String[] args) {
        chronicle.welcome();
        int playAgainChoice;
        do {
            playMatch();
            chronicle.thankYou(winner);
            do {
                chronicle.playAgain();
                playAgainChoice = inputValidator.val(1, 2);
            } while (playAgainChoice == 0);
        } while (playAgainChoice == 1);
    }

    private static void playMatch() {
        gameOver = false;
        isPlayerTurn = true;
        isPlayer = true;
        goodPick = false;
        winner = "";
        
        //===========================>>
        //===== Player Setup =====>>

        // species selection
        chronicle.combatantMenu();
        while (!goodPick) {
            speciesChoice = inputValidator.val(minChoice, maxChoice);
            if(speciesChoice != 0) {
                createCombatant(speciesChoice, isPlayer);
                goodPick = true;
            }
            else {
                chronicle.combatantMenu(); 
                goodPick = false;
            }
        } // while
        goodPick = false;

        isPlayerTurn = !isPlayerTurn; // now we are creating the enemy
        isPlayer = false; 

        //==========================>>
        //===== Enemy Setup =====>>

        // species selection
        speciesChoice = random.nextInt(3) + 1;
        createCombatant(speciesChoice, isPlayer);
        
        // Print both combatants and their equipment.
        chronicle.stats(player, player.getWeapon(), player.getArmour(), enemy, enemy.getWeapon(), enemy.getArmour());

        isPlayerTurn = !isPlayerTurn; // now we switch back to the player

        //====================>>
        //== Main Game Loop
        while(!gameOver) {
            if(isPlayerTurn) { // player turn
                chronicle.attackMenu();
                attackChoice = inputValidator.val(minChoice, maxChoice);

                damage = player.getWeapon().strike(player, player.getArmour(), attackChoice);
                damage = enemy.getArmour().damageReduction(damage);
                enemy.getArmour().setArmourEffectiveness(damage);
                
                if(damage > 0) {
                    chronicle.hitAmount(true, attackChoice, damage);
                    enemy.takeHealth(damage);
                    if(enemy.getHealth() <= 0) {
                        winner = "Champion";
                        gameOver = true;
                    }
                }
                else {
                    chronicle.miss(true, attackChoice);
                }
                isPlayerTurn = !isPlayerTurn;
            }
            else { // enemy turn
                attackChoice = random.nextInt(3) + 1;

                damage = enemy.getWeapon().strike(enemy, enemy.getArmour(), attackChoice);
                damage = player.getArmour().damageReduction(damage);
                player.getArmour().setArmourEffectiveness(damage);
                
                if(damage > 0) {
                    chronicle.hitAmount(false, attackChoice, damage);
                    player.takeHealth(damage);
                    if(player.getHealth() <= 0) {
                        winner = "Adversary";
                        gameOver = true;
                    }
                }
                else {
                    chronicle.miss(false, attackChoice);
                }
                isPlayerTurn = !isPlayerTurn;
            }
            // print turn stats
            chronicle.turnStats(player, player.getArmour(), enemy, enemy.getArmour());
        } // while()
    } // playMatch()

    // helper methods
    private static void createCombatant(int choice, boolean isPlayer) {
        if (isPlayer) {
            while (!goodPick) {
                chronicle.weaponMenu();
                weaponChoice = inputValidator.val(minChoice, maxChoice);
                if (weaponChoice < 1 || weaponChoice > 3) {
                    chronicle.invalidEquipment("armament");
                } else {
                    goodPick = true;
                }
            }
            goodPick = false;
            while (!goodPick) {
                chronicle.armourMenu();
                armourChoice = inputValidator.val(minChoice, maxChoice);
                if (armourChoice < 1 || armourChoice > 3) {
                    chronicle.invalidEquipment("armour");
                } else {
                    goodPick = true;
                }
            }
            if (choice == 1) { // human
                player = new Combatant(new Human(), createWeapon(weaponChoice), createArmour(armourChoice));
            }
            else if (choice == 2) { // orc
                player = new Combatant(new Orc(), createWeapon(weaponChoice), createArmour(armourChoice));
            }
            else if (choice == 3) { // elf
                player = new Combatant(new Elf(), createWeapon(weaponChoice), createArmour(armourChoice));
            }
        } else { // enemy
            weaponChoice = random.nextInt(3) + 1;
            armourChoice = random.nextInt(3) + 1;
            if (choice == 1) { // human
                enemy = new Combatant(new Human(), createWeapon(weaponChoice), createArmour(armourChoice));
            }
            else if (choice == 2) { // orc
                enemy = new Combatant(new Orc(), createWeapon(weaponChoice), createArmour(armourChoice));
            }
            else if (choice == 3) { // elf
                enemy = new Combatant(new Elf(), createWeapon(weaponChoice), createArmour(armourChoice));
            }
        } // else
    } // createCombatant()

    private static Armament createWeapon(int choice) {
        switch (choice) {
            case 1: // Aetherblade
                return new Aetherblade();
            case 2: // Stormlance
                return new Stormlance();
            case 3: // Earthcleaver
                return new Earthcleaver();
            default:
                return null;
        } // switch
    } // createWeapon()

    private static Wardgear createArmour(int choice) {
        switch (choice) {
            case 1: // Windwoven Armour
                return new Windwoven();
            case 2: // Runemail Armour
                return new Runemail();
            case 3: // Aetherplate Armour
                return new Aetherplate();
            default:
                return null;
        } // switch
    } // createArmour()
} // class
