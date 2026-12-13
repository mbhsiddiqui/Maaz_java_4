package ca.trios.aether.domain;

public enum WeaponProfile {
    AETHERBLADE("Aetherblade", 50, 10, 50, 100, 12, 5),
    STORMLANCE("Stormlance", 75, 15, 54, 97, 10, 15),
    EARTHCLEAVER("Earthcleaver", 140, 25, 59, 94, 8, 20);

    private static final int DEXTERITY_DIVISOR = 10;

    private final String displayName;
    private final int baseDamage;
    private final int dexterityRating;
    private final int baseHitThreshold;
    private final int hitRollBound;
    private final int strengthDivisor;
    private final int bonusBound;

    WeaponProfile(String displayName, int baseDamage, int dexterityRating, int baseHitThreshold,
                  int hitRollBound, int strengthDivisor, int bonusBound) {
        this.displayName = displayName;
        this.baseDamage = baseDamage;
        this.dexterityRating = dexterityRating;
        this.baseHitThreshold = baseHitThreshold;
        this.hitRollBound = hitRollBound;
        this.strengthDivisor = strengthDivisor;
        this.bonusBound = bonusBound;
    }

    public String displayName() {
        return displayName;
    }

    public int baseDamage() {
        return baseDamage;
    }

    public int dexterityRating() {
        return dexterityRating;
    }

    public int baseHitThreshold() {
        return baseHitThreshold;
    }

    public int maxHitRoll() {
        return hitRollBound;
    }

    public double hitProbability(int dexterity, ArmourProfile armour, AttackType attack) {
        int threshold = hitThreshold(dexterity, armour, attack);
        return (double) Math.clamp(hitRollBound - threshold + 1, 0, hitRollBound) / hitRollBound;
    }

    int hitThreshold(int dexterity, ArmourProfile armour, AttackType attack) {
        return baseHitThreshold + dexterityRating - dexterity / DEXTERITY_DIVISOR
                + armour.dexterityRating() / DEXTERITY_DIVISOR + attack.thresholdIncrease();
    }

    int rollToHit(RandomSource random) {
        return random.nextInt(hitRollBound) + 1;
    }

    int rollDamage(int strength, RandomSource random) {
        return baseDamage + strength / strengthDivisor + random.nextInt(bonusBound);
    }
}
