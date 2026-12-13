package ca.trios.aether.application;

import ca.trios.aether.domain.AttackType;
import ca.trios.aether.domain.Attributes;
import ca.trios.aether.domain.Battle;
import ca.trios.aether.domain.Loadout;
import ca.trios.aether.domain.RandomSource;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import java.util.function.Supplier;
import java.util.regex.Pattern;

import static ca.trios.aether.application.ArenaViews.*;

public final class ArenaService {
    private static final int MAX_NAME_LENGTH = 24;
    private static final Pattern EDGE_WHITESPACE = Pattern.compile("^\\s+|\\s+$", Pattern.UNICODE_CHARACTER_CLASS);

    private record IssuedCharacter(String name, Cosmetic cosmetic, Loadout loadout, Attributes attributes) {}

    private final Clock clock;
    private final Supplier<RandomSource> randomSources;
    private final SessionStore<IssuedCharacter> characters;
    private final SessionStore<BattleSession> battles;

    public ArenaService(Clock clock, Supplier<RandomSource> randomSources, int characterCapacity,
                        Duration characterLifetime, int battleCapacity, Duration battleLifetime) {
        this.clock = clock;
        this.randomSources = randomSources;
        characters = new SessionStore<>(characterCapacity, characterLifetime, "Character");
        battles = new SessionStore<>(battleCapacity, battleLifetime, "Battle");
    }

    // One lock covers session lookup, expiry and the entire player/enemy exchange.
    public synchronized CharacterSheet createCharacter(String name, Cosmetic cosmetic, Loadout loadout) {
        String trimmed = EDGE_WHITESPACE.matcher(name).replaceAll("");
        int length = trimmed.codePointCount(0, trimmed.length());
        if (length == 0 || length > MAX_NAME_LENGTH || name.codePoints().anyMatch(ArenaService::invalidNameCharacter)) {
            throw new ArenaFailure(ArenaFailure.Code.INVALID_REQUEST,
                    "Name must contain 1 to 24 characters and no control characters.");
        }

        Instant now = clock.instant();
        characters.requireSpace(now);
        UUID id = UUID.randomUUID();
        Attributes attributes = loadout.species().rollAttributes(randomSources.get());
        characters.add(id, new IssuedCharacter(trimmed, cosmetic, loadout, attributes), now);
        return new CharacterSheet(id, trimmed, cosmetic, Equipment.from(loadout), Stats.from(attributes));
    }

    private static boolean invalidNameCharacter(int codePoint) {
        return Character.isISOControl(codePoint) || Character.getType(codePoint) == Character.SURROGATE
                || Character.getType(codePoint) == Character.LINE_SEPARATOR
                || Character.getType(codePoint) == Character.PARAGRAPH_SEPARATOR;
    }

    public synchronized BattleUpdate createBattle(UUID characterId) {
        Instant now = clock.instant();
        var character = characters.require(characterId, now);
        battles.requireSpace(now);
        Battle domain = Battle.start(character.loadout(), character.attributes(), randomSources);
        return save(new BattleSession(character.name(), character.cosmetic(), domain), now);
    }

    public synchronized BattleUpdate getBattle(UUID id) {
        return battles.require(id, clock.instant()).current();
    }

    public synchronized BattleUpdate act(UUID id, UUID actionId, long expectedRevision, AttackType attack) {
        return battles.require(id, clock.instant()).act(new BattleSession.Action(actionId, expectedRevision, attack));
    }

    public synchronized BattleUpdate rematch(UUID id) {
        Instant now = clock.instant();
        BattleSession previous = battles.require(id, now);
        if (previous.successor() != null) {
            return battles.require(previous.successor(), now).current();
        }
        BattleState state = previous.current().battle();
        if (!state.phase().isFinished()) {
            throw new ArenaFailure(ArenaFailure.Code.BATTLE_IN_PROGRESS, "Battle must finish before rematch.", state);
        }

        battles.requireSpace(now);
        return save(previous.rematch(), now);
    }

    public synchronized void removeExpired() {
        Instant now = clock.instant();
        characters.removeExpired(now);
        battles.removeExpired(now);
    }

    private BattleUpdate save(BattleSession battle, Instant now) {
        BattleUpdate initial = battle.current();
        battles.add(initial.battle().id(), battle, now);
        return initial;
    }
}
