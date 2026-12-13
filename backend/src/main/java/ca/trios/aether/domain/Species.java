package ca.trios.aether.domain;

public enum Species {
    HUMAN("Human", new Range(80, 279), new Range(75, 174), new Range(50, 99)),
    ORC("Orc", new Range(80, 279), new Range(75, 224), new Range(50, 149)),
    ELF("Elf", new Range(80, 179), new Range(75, 174), new Range(200, 299));

    private final String displayName;
    private final Range healthRange;
    private final Range strengthRange;
    private final Range dexterityRange;

    Species(String displayName, Range healthRange, Range strengthRange, Range dexterityRange) {
        this.displayName = displayName;
        this.healthRange = healthRange;
        this.strengthRange = strengthRange;
        this.dexterityRange = dexterityRange;
    }

    public String displayName() {
        return displayName;
    }

    public Range healthRange() {
        return healthRange;
    }

    public Range strengthRange() {
        return strengthRange;
    }

    public Range dexterityRange() {
        return dexterityRange;
    }

    public Attributes rollAttributes(RandomSource random) {
        return new Attributes(healthRange.roll(random), strengthRange.roll(random), dexterityRange.roll(random));
    }

    public record Range(int min, int max) {
        private int roll(RandomSource random) {
            return min + random.nextInt(max - min + 1);
        }
    }
}
