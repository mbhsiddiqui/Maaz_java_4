package ca.trios.aether.domain;

public enum AttackType {
    SWIFT_STRIKE("Swift Strike", 2),
    CRUSHING_BLOW("Crushing Blow", 4),
    SIGNATURE_STRIKE("Signature Strike", 6);

    private final String displayName;
    private final int thresholdIncrease;

    AttackType(String displayName, int thresholdIncrease) {
        this.displayName = displayName;
        this.thresholdIncrease = thresholdIncrease;
    }

    public String displayName() {
        return displayName;
    }

    public int thresholdIncrease() {
        return thresholdIncrease;
    }
}
