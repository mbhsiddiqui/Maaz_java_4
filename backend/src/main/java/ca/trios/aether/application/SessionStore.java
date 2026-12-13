package ca.trios.aether.application;

import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

final class SessionStore<T> {
    private record Entry<T>(T session, Instant expiresAt) {}

    private final Map<UUID, Entry<T>> entries = new HashMap<>();
    private final int capacity;
    private final Duration lifetime;
    private final String sessionType;

    SessionStore(int capacity, Duration lifetime, String sessionType) {
        if (capacity < 1 || lifetime.isNegative() || lifetime.isZero()) {
            throw new IllegalArgumentException("Session limits must be positive");
        }
        this.capacity = capacity;
        this.lifetime = lifetime;
        this.sessionType = sessionType;
    }

    void requireSpace(Instant now) {
        removeExpired(now);
        if (entries.size() >= capacity) {
            throw new ArenaFailure(ArenaFailure.Code.CAPACITY_REACHED, sessionType + " session capacity reached.");
        }
    }

    void add(UUID id, T session, Instant now) {
        entries.put(id, new Entry<>(session, now.plus(lifetime)));
    }

    T require(UUID id, Instant now) {
        Entry<T> entry = entries.get(id);
        if (entry != null && entry.expiresAt().isAfter(now)) {
            return entry.session();
        }
        entries.remove(id);
        throw new ArenaFailure(ArenaFailure.Code.SESSION_NOT_FOUND, sessionType + " session not found or expired.");
    }

    void removeExpired(Instant now) {
        entries.values().removeIf(entry -> !entry.expiresAt().isAfter(now));
    }
}
