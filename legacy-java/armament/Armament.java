
package armament;
import combatant.*;
import wardgear.*;
import java.util.Random;

public abstract class Armament {
    protected String type;
    protected int baseDamage;
    protected int dexterityCost;
    protected Random randNum = new Random();

    public Armament() {};

    //===============>>
    //== getters ==>>
    public String getType() {
        return this.type;
    } // getType
    
    public int getBaseDamage() {
        return this.baseDamage;
    } // getBaseDamage()

    public int getDexterityCost() {
        return this.dexterityCost;
    } // getDexterityCost()

    // polymorphic example
    public abstract int strike(Combatant player, Wardgear armour, int attackChoice); // strike()

    //===============>>
    //== setters ==>>
    public void setType(String type) {
        this.type = type;
    } // setType()

    public void setBaseDamage(int baseDamage) {
        this.baseDamage = baseDamage;
    } // setBaseDamage()

    public void setDexterityCost(int dexterityCost) {
        this.dexterityCost = dexterityCost;
    } // setDexterityCost()
    
} // class