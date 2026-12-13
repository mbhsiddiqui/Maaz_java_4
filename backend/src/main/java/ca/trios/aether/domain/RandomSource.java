package ca.trios.aether.domain;

@FunctionalInterface
public interface RandomSource {
    /** Returns a value from zero (inclusive) to bound (exclusive). */
    int nextInt(int bound);
}
