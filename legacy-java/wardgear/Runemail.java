
package wardgear;

public class Runemail extends Wardgear {
    // attrs
    private int protectionAmount = 75; // 7
    private int dexterityCost = 20;
    private final int CRIT_DAMAGE = 50;

    // constructor
    public Runemail() {
        super();
        super.setProtectionAmount(protectionAmount);
        super.setDexterityCost(dexterityCost);
        super.setType("Runemail Armour");
    } // constructor()

    public void setArmourEffectiveness(int damage) {
        if(damage >= CRIT_DAMAGE) {
            this.protectionAmount -= randNum.nextInt(10) + 5; // 5 - 14
            super.setProtectionAmount(this.protectionAmount);
        }
    } // setArmourEffectiveness()
    
} // class