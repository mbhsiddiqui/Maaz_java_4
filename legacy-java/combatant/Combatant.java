
package combatant;
import java.util.Random;
import armament.Armament;
import wardgear.Wardgear;

public class Combatant {
    // protected is private externally and public internally
    private final Species species; // the species of the combatant
    private Armament weapon; // the weapon of the combatant
    private Wardgear armour; // the armour of the combatant
    protected int health; // your hit points
    protected int strength; // used as a damage bonus
    protected int dexterity; // used to help the hit chance

    protected Random randNum = new Random();

    public Combatant(Species species, Armament weapon, Wardgear armour) {
        if (species == null) {
            throw new IllegalArgumentException("Species cannot be null");
        }
        if (weapon == null) {
            throw new IllegalArgumentException("Armament cannot be null");
        }
        if (armour == null) {
            throw new IllegalArgumentException("Wardgear cannot be null");
        }

        this.species = species;
        this.weapon = weapon;
        this.armour = armour;
        this.health = species.getMinInitHealth() + randNum.nextInt(species.getMaxInitHealth() - species.getMinInitHealth() + 1);
        this.strength = species.getMinInitStrength() + randNum.nextInt(species.getMaxInitStrength() - species.getMinInitStrength() + 1);
        this.dexterity = species.getMinInitDexterity() + randNum.nextInt(species.getMaxInitDexterity() - species.getMinInitDexterity() + 1);
    } // constructor

    //===============>>
    //== getters ==>>
    public int getHealth() {
        return this.health < 0 ? 0 : this.health;
    } // getHealth()
    
    public String getType() {
        return this.species.getType();
    } // getType()

    public int getStrength() {
        return this.strength;
    } // getStrength()

    public int getDexterity() {
        return this.dexterity;
    } // getDexterity()

    public Armament getWeapon() {
        return this.weapon;
    } // getWeapon()

    public Wardgear getArmour() {
        return this.armour;
    } // getArmour()

    //===============>>
    //== setters ==>>
    public void setHealth(int health) {
        this.health = health;
    } // setHealth()

    public void setStrength(int strength) {
        this.strength = strength;
    } // setStrength()

    public void setDexterity(int dexterity) {
        this.dexterity = dexterity;
    } // setDexterity()

    public void takeHealth(int damageAmount) {
        this.health -= damageAmount;
    } // takeHealth()

    public void equipWeapon(Armament weapon) {
        if (weapon == null) {
            throw new IllegalArgumentException("Armament cannot be null");
        }
        this.weapon = weapon;
    } // equipWeapon()

    public void equipArmour(Wardgear armour) {
        if (armour == null) {
            throw new IllegalArgumentException("Wardgear cannot be null");
        }
        this.armour = armour;
    } // equipArmour()

} // class