package combatant;

public abstract class Species {
    private final String type;
    private final int minInitHealth;
    private final int maxInitHealth;
    private final int minInitStrength;
    private final int maxInitStrength;
    private final int minInitDexterity;
    private final int maxInitDexterity;

    protected Species(String type, int minInitHealth, int maxInitHealth, int minInitStrength, int maxInitStrength, int minInitDexterity, int maxInitDexterity) {
        this.type = type;
        this.minInitHealth = minInitHealth;
        this.maxInitHealth = maxInitHealth;
        this.minInitStrength = minInitStrength;
        this.maxInitStrength = maxInitStrength;
        this.minInitDexterity = minInitDexterity;
        this.maxInitDexterity = maxInitDexterity;
    } // constructor

    /* 
    *   Getters
    */

    public String getType() {
        return this.type;
    } // getType()

    public int getMinInitHealth() {
        return this.minInitHealth;
    } // getMinInitHealth()

    public int getMaxInitHealth() {
        return this.maxInitHealth;
    } // getMaxInitHealth()

    public int getMinInitStrength() {
        return this.minInitStrength;
    } // getMinInitStrength()

    public int getMaxInitStrength() {
        return this.maxInitStrength;
    } // getMaxInitStrength()

    public int getMinInitDexterity() {
        return this.minInitDexterity;
    } // getMinInitDexterity()

    public int getMaxInitDexterity() {
        return this.maxInitDexterity;
    } // getMaxInitDexterity()
}
