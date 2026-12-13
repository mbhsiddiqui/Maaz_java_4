

package wardgear;

public class Aetherplate extends Wardgear {
    // attrs
    private int protectionAmount = 100; // 10
    private int dexterityCost = 30;
    private final int CRIT_DAMAGE = 75;

    // constructor
    public Aetherplate() {
        super();
        super.setProtectionAmount(protectionAmount);
        super.setDexterityCost(dexterityCost);
        super.setType("Aetherplate Armour");
    } // constructor()

    public void setArmourEffectiveness(int damage) {
        if(damage >= CRIT_DAMAGE) {
            this.protectionAmount -= randNum.nextInt(20) + 9; // 9 - 28
            super.setProtectionAmount(this.protectionAmount);
        }
    } // setArmourEffectiveness()
    
} // class