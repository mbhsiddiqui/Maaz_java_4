package ca.trios.aether.domain;

final class Armour {
    private static final int PROTECTION_DIVISOR = 10;

    private final ArmourProfile profile;
    private final RandomSource random;
    private int protection;

    Armour(ArmourProfile profile, RandomSource random) {
        this.profile = profile;
        this.random = random;
        this.protection = profile.initialProtection();
    }

    int protection() {
        return protection;
    }

    int defend(int rawDamage) {
        // Signed protection and integer division also apply after protection crosses zero.
        int reducedDamage = rawDamage > 0 ? rawDamage - protection / PROTECTION_DIVISOR : 0;
        protection -= profile.protectionLost(reducedDamage, random);
        return reducedDamage;
    }
}
