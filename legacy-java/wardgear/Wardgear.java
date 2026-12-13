
package wardgear;

import java.util.Random;

public abstract class Wardgear {
    // attrs/fields/props
    protected int protectionAmount;
    protected int dexterityCost;
    protected String type;
    protected Random randNum = new Random();

    // constructor
    public Wardgear() {}

    //===============>>
    //== getters ==>>
    public int getProtectionAmount() {
        return this.protectionAmount;
    }
    public int getDexterityCost() {
        return this.dexterityCost;
    }
    public String getType() {
        return this.type;
    }
    public int damageReduction(int damage) {
        int finalDamage = 0;
        if(damage > 0) {
            return finalDamage = damage -= this.protectionAmount / 10;
        }
        return finalDamage;
    } // damageReduction()

    //===============>>
    //== setters ==>>
    public void setProtectionAmount(int protectionAmount) {
        this.protectionAmount = protectionAmount;
    }
    public void setDexterityCost(int dexterityCost) {
        this.dexterityCost = dexterityCost;
    }
    public void setType(String type) {
        this.type = type;
    }

    public abstract void setArmourEffectiveness(int damage);
    
} // class