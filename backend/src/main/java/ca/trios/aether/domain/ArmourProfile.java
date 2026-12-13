package ca.trios.aether.domain;

public enum ArmourProfile {
    WINDWOVEN("Windwoven Armour", 50, 10),
    RUNEMAIL("Runemail Armour", 75, 20),
    AETHERPLATE("Aetherplate Armour", 100, 30);

    private static final int RUNEMAIL_WEAR_THRESHOLD = 50;
    private static final int AETHERPLATE_WEAR_THRESHOLD = 75;
    private static final int DAMAGE_PER_EXTRA_WINDWOVEN_WEAR = 10;

    private final String displayName;
    private final int initialProtection;
    private final int dexterityRating;

    ArmourProfile(String displayName, int initialProtection, int dexterityRating) {
        this.displayName = displayName;
        this.initialProtection = initialProtection;
        this.dexterityRating = dexterityRating;
    }

    public String displayName() {
        return displayName;
    }

    public int initialProtection() {
        return initialProtection;
    }

    public int dexterityRating() {
        return dexterityRating;
    }

    int protectionLost(int reducedDamage, RandomSource random) {
        return switch (this) {
            // Even a miss consumes the original Windwoven draw with bound one.
            case WINDWOVEN -> random.nextInt(1) + 1 + reducedDamage / DAMAGE_PER_EXTRA_WINDWOVEN_WEAR;
            case RUNEMAIL -> reducedDamage >= RUNEMAIL_WEAR_THRESHOLD ? random.nextInt(10) + 5 : 0;
            case AETHERPLATE -> reducedDamage >= AETHERPLATE_WEAR_THRESHOLD ? random.nextInt(20) + 9 : 0;
        };
    }
}
