package ca.trios.aether.domain;

import java.util.ArrayDeque;
import java.util.Queue;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

final class ScriptedRandom implements RandomSource {
    private record Draw(int bound, int value) {
    }

    private final Queue<Draw> draws = new ArrayDeque<>();

    ScriptedRandom(int... pairs) {
        then(pairs);
    }

    ScriptedRandom then(int... pairs) {
        assertEquals(0, pairs.length % 2, "Script requires bound/value pairs");
        for (int index = 0; index < pairs.length; index += 2) {
            draws.add(new Draw(pairs[index], pairs[index + 1]));
        }
        return this;
    }

    @Override
    public int nextInt(int bound) {
        Draw draw = draws.poll();
        assertNotNull(draw, () -> "Unexpected draw with bound " + bound);
        assertEquals(draw.bound(), bound, "RNG bound and draw order");
        assertTrue(draw.value() >= 0 && draw.value() < bound, "Scripted value is out of range");
        return draw.value();
    }

    void verifyConsumed() {
        assertTrue(draws.isEmpty(), () -> "Unconsumed draws " + draws);
    }
}
